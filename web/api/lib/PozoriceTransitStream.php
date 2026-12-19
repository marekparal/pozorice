<?php
declare(strict_types=1);
namespace Pozorice;
/** Bounded RFC6455 text subscriber for a single fixed provider. No daemon required. */
final class PozoriceTransitStream
{
    public static function frame(string &$buffer): ?array
    {
        if(strlen($buffer)<2)return null;$a=ord($buffer[0]);$b=ord($buffer[1]);$n=$b&127;$offset=2;
        if(($a&0x70)||($b&0x80))throw new \RuntimeException('Unsupported server frame');
        if($n===126){if(strlen($buffer)<4)return null;$n=unpack('n',substr($buffer,2,2))[1];$offset=4;}
        elseif($n===127){if(strlen($buffer)<10)return null;$parts=unpack('Nhigh/Nlow',substr($buffer,2,8));if($parts['high']!==0)throw new \RuntimeException('Frame too large');$n=$parts['low'];$offset=10;}
        $opcode=$a&15;$fin=(bool)($a&128);if($n>65536||($opcode>=8&&(!$fin||$n>125)))throw new \RuntimeException('Frame limit');
        if(strlen($buffer)<$offset+$n)return null;$payload=substr($buffer,$offset,$n);$buffer=substr($buffer,$offset+$n);return [$opcode,$fin,$payload];
    }
    private static function send($socket,int $opcode,string $payload): void
    {
        $mask=random_bytes(4);$masked='';for($i=0;$i<strlen($payload);$i++)$masked.=$payload[$i]^$mask[$i%4];$frame=chr(128|$opcode).chr(128|strlen($payload)).$mask.$masked;
        if(fwrite($socket,$frame)!==strlen($frame))throw new \RuntimeException('Socket write');
    }
    public static function collect(array $trackedIds=[]): array
    {
        $deadline=microtime(true)+40;$host='gis.brno.cz';$context=stream_context_create(['ssl'=>['verify_peer'=>true,'verify_peer_name'=>true,'peer_name'=>$host,'SNI_enabled'=>true]]);
        $socket=stream_socket_client('tls://'.$host.':443',$error,$description,5,STREAM_CLIENT_CONNECT,$context);if(!$socket)throw new \RuntimeException('TLS connection');
        try{stream_set_timeout($socket,4);$key=base64_encode(random_bytes(16));
            $request="GET /geoevent/ws/services/Kordis_stream/StreamServer/subscribe HTTP/1.1\r\nHost: $host\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: $key\r\nSec-WebSocket-Version: 13\r\nUser-Agent: Pozorice-Web/1.0\r\n\r\n";
            if(fwrite($socket,$request)!==strlen($request))throw new \RuntimeException('Handshake write');$status=fgets($socket,1024);
            if(!is_string($status)||!preg_match('~^HTTP/1\.[01] 101(?: |\r)~',$status))throw new \RuntimeException('Handshake status');$headers=[];$size=0;
            while(true){if(microtime(true)>$deadline)throw new \RuntimeException('Deadline');$line=fgets($socket,8192);if($line===false||($size+=strlen($line))>8192)throw new \RuntimeException('Handshake headers');if(trim($line)==='')break;$parts=explode(':',$line,2);if(count($parts)===2)$headers[strtolower(trim($parts[0]))]=trim($parts[1]);}
            $accept=base64_encode(sha1($key.'258EAFA5-E914-47DA-95CA-C5AB0DC85B11',true));
            if(($headers['sec-websocket-accept']??'')!==$accept||strtolower($headers['upgrade']??'')!=='websocket'||!str_contains(strtolower($headers['connection']??''),'upgrade'))throw new \RuntimeException('Handshake validation');
            stream_set_blocking($socket,false);$buffer='';$fragment='';$fragmented=false;$vehicles=[];$removed=[];$known=array_fill_keys(array_slice($trackedIds,0,100),true);$received=0;$bytes=0;$lastData=microtime(true);
            while(microtime(true)<$deadline){$read=[$socket];$write=null;$except=null;$ready=stream_select($read,$write,$except,1);if($ready===false)throw new \RuntimeException('Socket select');
                if($ready){$chunk=fread($socket,8192);if($chunk===false||($chunk===''&&feof($socket)))break;$bytes+=strlen($chunk);if($bytes>8*1024*1024)throw new \RuntimeException('Stream limit');$buffer.=$chunk;$lastData=microtime(true);}
                while(($frame=self::frame($buffer))!==null){[$opcode,$fin,$payload]=$frame;if($opcode===8)break 2;if($opcode===9){self::send($socket,10,$payload);continue;}if($opcode===10)continue;
                    if($opcode===1){if($fragmented)throw new \RuntimeException('Fragment order');$fragment=$payload;$fragmented=!$fin;}elseif($opcode===0&&$fragmented){$fragment.=$payload;$fragmented=!$fin;}else throw new \RuntimeException('Unsupported opcode');
                    if(strlen($fragment)>65536)throw new \RuntimeException('Message limit');if(!$fin)continue;$message=json_decode($fragment,true,16);$fragment='';
                    if(!is_array($message)||!is_numeric($message['attributes']['TimeUpdated']??null))continue;$received=time();$v=PozoriceTransit::normalize($message,time());if(!$v)continue;
                    $id=$v['id'];$latest=max($vehicles[$id]['updatedAt']??0,$removed[$id]['updatedAt']??0);if($v['updatedAt']<$latest)continue;
                    if(isset($v['remove'])){unset($vehicles[$id]);if(isset($known[$id]))$removed[$id]=['id'=>$id,'updatedAt'=>$v['updatedAt']];}
                    elseif(isset($vehicles[$id])||count($vehicles)<100){$vehicles[$id]=$v;unset($removed[$id]);}
                }
                if($received&&microtime(true)-$lastData>=2&&!$fragmented&&$buffer==='')break;
            }
            if(!$received||$fragmented||$buffer!=='')throw new \RuntimeException('Incomplete snapshot');self::send($socket,8,pack('n',1000));return ['vehicles'=>array_values($vehicles),'removed'=>array_values($removed),'receivedAt'=>$received];
        }finally{fclose($socket);}
    }
}
