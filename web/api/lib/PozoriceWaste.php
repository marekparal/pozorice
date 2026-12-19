<?php
declare(strict_types=1);
namespace Pozorice;

/** Public community calendar, one shared download per six hours while used. */
final class PozoriceWaste
{
    public const URL='https://calendar.google.com/calendar/ical/d03d6b9156098999557aa133ca0a392c0d04aeaa2ff08257c3525ddc2b4499e4%40group.calendar.google.com/public/basic.ics';
    public function __construct(private string $dir, private ?\Closure $transport=null) {}
    public static function parse(string $ics): array
    {
        if(strlen($ics)>1000000||!str_contains($ics,'BEGIN:VCALENDAR')||!str_contains($ics,'END:VCALENDAR'))throw new \RuntimeException('calendar');
        $ics=preg_replace('/\r?\n[ \t]/','',$ics);$events=[];$row=null;
        foreach(preg_split('/\r?\n/',$ics) as $line){
            if($line==='BEGIN:VEVENT'){$row=[];continue;}
            if($line==='END:VEVENT'){
                if(($row['STATUS']??'')==='CANCELLED'){$row=null;continue;}
                if(!$row||array_filter(array_keys($row),fn($k)=>preg_match('/^(RRULE|RDATE|EXDATE|RECURRENCE-ID)(;|$)/',$k)))throw new \RuntimeException('unsupported recurrence');
                $date=$row['DTSTART;VALUE=DATE']??'';$dt=\DateTimeImmutable::createFromFormat('!Ymd',$date);
                if(!$dt||$dt->format('Ymd')!==$date||!isset($row['UID'],$row['SUMMARY']))throw new \RuntimeException('unsupported event');
                $title=strtr($row['SUMMARY'],['\\n'=>"\n",'\\N'=>"\n",'\\,'=>',','\\;'=>';','\\\\'=>'\\']);
                $kind=match($title){'Pozořice: svoz bioodpadu'=>'bio','Pozořice: svoz papíru'=>'paper','Pozořice: svoz plastu'=>'plastic','Pozořice: svoz směsného odpadu'=>'mixed',default=>'other'};
                if(mb_strlen($title)>200)throw new \RuntimeException('title');
                $events[$row['UID']]=['date'=>$dt->format('Y-m-d'),'kind'=>$kind,'title'=>$title];$row=null;continue;
            }
            if($row!==null&&str_contains($line,':')){[$key,$value]=explode(':',$line,2);$row[$key]=$value;}
        }
        if($row!==null)throw new \RuntimeException('incomplete');
        if(count($events)>2000)throw new \RuntimeException('limit');
        $events=array_values($events);usort($events,fn($a,$b)=>[$a['date'],$a['kind']]<=>[$b['date'],$b['kind']]);return $events;
    }
    private function download(): string
    {
        if($this->transport)return ($this->transport)();
        $ch=curl_init(self::URL);$body='';
        curl_setopt_array($ch,[CURLOPT_FOLLOWLOCATION=>false,CURLOPT_CONNECTTIMEOUT=>15,CURLOPT_TIMEOUT=>30,CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,CURLOPT_USERAGENT=>'Pozorice-Web-Waste/1.0',CURLOPT_WRITEFUNCTION=>static function($ch,$part)use(&$body){if(strlen($body)+strlen($part)>1000000)return 0;$body.=$part;return strlen($part);}]);
        try{if(curl_exec($ch)===false||curl_getinfo($ch,CURLINFO_HTTP_CODE)!==200)throw new \RuntimeException('provider');return $body;}finally{curl_close($ch);}
    }
    private function read(): array { $p=$this->dir.'/state.json';return is_file($p)?json_decode((string)file_get_contents($p),true,32,JSON_THROW_ON_ERROR):[]; }
    private function save(array $s): void
    {
        $tmp=tempnam($this->dir,'waste-');try{if(!$tmp||file_put_contents($tmp,json_encode($s,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE))===false||!rename($tmp,$this->dir.'/state.json'))throw new \RuntimeException('cache');}finally{if($tmp&&is_file($tmp))unlink($tmp);}
    }
    public function get(int $now): array
    {
        if(!is_dir($this->dir)&&!mkdir($this->dir,0700,true)&&!is_dir($this->dir))throw new \RuntimeException('directory');
        $s=$this->read();
        if(($s['nextCheck']??0)<=$now){
            $lock=fopen($this->dir.'/update.lock','c');if(!$lock)throw new \RuntimeException('lock');
            try{if(flock($lock,LOCK_EX|LOCK_NB)){
                $s=$this->read();if(($s['nextCheck']??0)<=$now){
                    // Reserve the retry interval before contacting Google, including crashes/timeouts.
                    $s['nextCheck']=$now+900;$this->save($s);
                    try{$s['events']=self::parse($this->download());$s['updatedAt']=$now;$s['failures']=0;$s['failed']=false;$s['nextCheck']=$now+21600;}
                    catch(\Throwable $e){$s['failed']=true;$s['failures']=min(6,($s['failures']??0)+1);$s['nextCheck']=$now+min(21600,900*2**($s['failures']-1));}
                    $this->save($s);
                }
            }}finally{fclose($lock);}
        }
        $valid=isset($s['updatedAt'])&&$now-$s['updatedAt']<=604800;
        return ['status'=>!$valid?'unavailable':(($s['failed']??false)?'stale':'ready'),'updatedAt'=>$s['updatedAt']??null,'events'=>$valid?($s['events']??[]):[]];
    }
}
