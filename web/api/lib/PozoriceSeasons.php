<?php
declare(strict_types=1);
namespace Pozorice;

/** Small, shared Sentinel-2 crops. Fixed provider and extent; no per-visitor provider calls. */
final class PozoriceSeasons
{
    public const PROVIDER='https://planetarycomputer.microsoft.com';
    public const BBOX='-586842.312524671,-1162120.9314414328,-582042.312524671,-1158720.9314414328';
    private float $deadline=0;
    public function __construct(private string $dir,private ?\Closure $transport=null,private ?string $seedDir=null) {}
    private function state(): array
    {
        $path=$this->dir.'/manifest.json';
        if(is_file($path))return json_decode((string)file_get_contents($path),true,32,JSON_THROW_ON_ERROR);
        $path=($this->seedDir??'').'/manifest.json';if(!$this->seedDir||!is_file($path))return [];
        $s=json_decode((string)file_get_contents($path),true,32,JSON_THROW_ON_ERROR);
        foreach($s['slots']??[] as $entry)$s['scenes'][$entry['id']]=$entry;return $s;
    }
    public function imagePath(string $file): ?string
    {
        if(!preg_match('/^[a-f0-9]{32}\.png$/D',$file))return null;
        foreach([$this->dir,$this->seedDir] as $dir)if($dir&&is_file($dir.'/'.$file))return $dir.'/'.$file;
        return null;
    }
    private function init(): void {if(!is_dir($this->dir)&&!mkdir($this->dir,0700,true)&&!is_dir($this->dir))throw new \RuntimeException('cache');}
    public static function ranges(\DateTimeImmutable $now): array
    {
        $year=(int)$now->format('Y');$month=(int)$now->format('n');$end=$now->format('Y-m-d\TH:i:s\Z');
        $r=['latest'=>[$now->modify('-90 days')->format('Y-m-d').'T00:00:00Z',$end]];
        foreach(['spring'=>3,'summer'=>6,'autumn'=>9,'winter'=>12] as $key=>$start){$y=$year-($month<$start?1:0);$from=new \DateTimeImmutable(sprintf('%04d-%02d-01T00:00:00Z',$y,$start));$until=$from->modify('+3 months')->modify('-1 second');$r[$key]=[$from->format('Y-m-d\TH:i:s\Z'),min($end,$until->format('Y-m-d\TH:i:s\Z'))];}return $r;
    }
    private function get(string $path,int $limit=3000000): string
    {
        $remaining=$this->deadline-microtime(true);if($remaining<1)throw new \RuntimeException('Update deadline');
        if($this->transport){$body=($this->transport)(self::PROVIDER.$path,$limit);if(!is_string($body)||strlen($body)>$limit)throw new \RuntimeException('Transport limit');return $body;}
        $ch=curl_init(self::PROVIDER.$path);$body='';
        curl_setopt_array($ch,[CURLOPT_FOLLOWLOCATION=>false,CURLOPT_CONNECTTIMEOUT=>15,CURLOPT_TIMEOUT=>(int)min(20,$remaining),CURLOPT_USERAGENT=>'Pozorice-Web-Seasons/1.0',CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,CURLOPT_WRITEFUNCTION=>static function($ch,$part)use(&$body,$limit){if(strlen($body)+strlen($part)>$limit)return 0;$body.=$part;return strlen($part);}]);
        try{if(curl_exec($ch)===false||curl_getinfo($ch,CURLINFO_HTTP_CODE)!==200)throw new \RuntimeException('Provider unavailable');return $body;}finally{curl_close($ch);}
    }
    private function crop(string $collection,string $id,string $asset): string
    {
        $q=['collection'=>$collection,'item'=>$id,'assets'=>$asset,'coord_crs'=>'EPSG:5514','dst_crs'=>'EPSG:5514','resampling'=>'nearest'];if($asset!=='visual')$q['rescale']='0,255';
        return $this->get('/api/data/v1/item/bbox/'.self::BBOX.'/480x340.png?'.http_build_query($q));
    }
    private static function png(string $bytes): \GdImage
    {
        $info=getimagesizefromstring($bytes);if(!$info||$info[0]!==480||$info[1]!==340||$info[2]!==IMAGETYPE_PNG)throw new \RuntimeException('Invalid raster');
        $im=imagecreatefromstring($bytes);if(!$im)throw new \RuntimeException('Raster decoding');return $im;
    }
    public static function quality(\GdImage $scl): array
    {
        $bad=0;$missing=0;$total=imagesx($scl)*imagesy($scl);
        for($y=0;$y<imagesy($scl);$y++)for($x=0;$x<imagesx($scl);$x++){$c=imagecolorsforindex($scl,imagecolorat($scl,$x,$y));$v=$c['red'];if($c['alpha']>0||in_array($v,[0,1,7],true))$missing++;if(in_array($v,[3,8,9,10],true))$bad++;}
        return ['cloudPercent'=>round(100*$bad/$total,3),'missingPercent'=>round(100*$missing/$total,3),'clear'=>$bad===0&&$missing/$total<=.01];
    }
    private function save(array $state): void
    {
        $temp=tempnam($this->dir,'manifest-');try{if($temp===false||file_put_contents($temp,json_encode($state,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE))===false||!rename($temp,$this->dir.'/manifest.json'))throw new \RuntimeException('Atomic cache write');}finally{if($temp&&is_file($temp))unlink($temp);}
    }
    public function manifest(): array
    {
        $s=$this->state();
        return ['checkedAt'=>$s['checkedAt']??null,'status'=>$s['status']??'waiting','slots'=>$s['slots']??(object)[],'resolution'=>10,'projection'=>'EPSG:5514'];
    }
    public function update(?\DateTimeImmutable $now=null): array
    {
        $now??=new \DateTimeImmutable('now',new \DateTimeZone('UTC'));$this->init();$lock=fopen($this->dir.'/update.lock','c');if(!$lock)throw new \RuntimeException('lock');
        if(!flock($lock,LOCK_EX|LOCK_NB)){fclose($lock);return ['status'=>'busy'];}
        try{
            $s=$this->state();
            if(($s['nextCheck']??0)>$now->getTimestamp())return ['status'=>'throttled'];
            $this->deadline=microtime(true)+100;
            $s['nextCheck']=$now->getTimestamp()+86400;$s['checkedAt']=$now->format(DATE_ATOM);$s['status']='checking';$this->save($s);
            try{
                $landFile=$this->dir.'/landcover.png';
                if(!is_file($landFile)){ $bytes=$this->crop('esa-worldcover','ESA_WorldCover_10m_2021_v200_N48E015','map');self::png($bytes);if(file_put_contents($landFile,$bytes)===false)throw new \RuntimeException('land mask'); }
                $land=self::png((string)file_get_contents($landFile));$errors=0;$downloads=0;
                foreach(self::ranges($now) as $slot=>[$from,$to]){
                    try{
                        $query=['collections'=>'sentinel-2-l2a','bbox'=>'16.75,49.18,16.84,49.24','datetime'=>$from.'/'.$to,'limit'=>24,'sortby'=>'-properties.datetime','fields'=>'id,properties.datetime,properties.eo:cloud_cover'];
                        $catalog=json_decode($this->get('/api/stac/v1/search?'.http_build_query($query)),true,64,JSON_THROW_ON_ERROR);$attempts=0;$chosen=null;
                        foreach($catalog['features']??[] as $item){
                            $id=$item['id']??'';$date=$item['properties']['datetime']??'';if(!preg_match('/^S2[ABC]_MSIL2A_[A-Z0-9_]+$/D',$id)||!is_string($date)||strtotime($date)===false||strtotime($date)>strtotime($to)||strtotime($date)<strtotime($from))continue;
                            if(isset($s['rejected'][$id]))continue;
                            if(isset($s['scenes'][$id])&&$this->imagePath($s['scenes'][$id]['file'])!==null){$chosen=$s['scenes'][$id];break;}
                            if(++$attempts>6)break;
                            $scl=self::png($this->crop('sentinel-2-l2a',$id,'SCL'));$quality=self::quality($scl);$downloads++;
                            if(!$quality['clear']){$s['rejected'][$id]=$quality;imagedestroy($scl);continue;}
                            $visual=self::png($this->crop('sentinel-2-l2a',$id,'visual'));$downloads++;imagealphablending($visual,false);imagesavealpha($visual,true);
                            for($y=0;$y<340;$y++)for($x=0;$x<480;$x++){
                                $cover=imagecolorsforindex($land,imagecolorat($land,$x,$y));$class=imagecolorsforindex($scl,imagecolorat($scl,$x,$y));
                                if(!in_array($cover['red'],[10,20,30,40,60,70],true)||!in_array($class['red'],[2,4,5,11],true)||$cover['alpha']>0||$class['alpha']>0){imagesetpixel($visual,$x,$y,0x7f000000);}
                            }
                            $file=substr(hash('sha256',$id.':worldcover2021:v1'),0,32).'.png';$tmp=tempnam($this->dir,'raster-');
                            try{if($tmp===false||!imagepng($visual,$tmp)||!rename($tmp,$this->dir.'/'.$file))throw new \RuntimeException('Raster cache');}finally{if($tmp&&is_file($tmp))unlink($tmp);imagedestroy($visual);imagedestroy($scl);}
                            $chosen=['id'=>$id,'date'=>$date,'file'=>$file,'cloudPercent'=>$quality['cloudPercent'],'missingPercent'=>$quality['missingPercent'],'source'=>self::PROVIDER.'/api/stac/v1/collections/sentinel-2-l2a/items/'.$id];$s['scenes'][$id]=$chosen;break;
                        }
                        if($chosen)$s['slots'][$slot]=$chosen;
                        // Keep the previous good image on clouds, missing coverage or a provider outage.
                        $this->save($s);
                    }catch(\Throwable $e){$errors++;}
                }
                imagedestroy($land);$s['status']=$errors||count($s['slots']??[])<5?'partial':'ready';$s['lastDownloads']=$downloads;
                // Bound metadata growth; referenced raster files remain immutable for existing tabs.
                if(count($s['rejected']??[])>300)$s['rejected']=array_slice($s['rejected'],-300,null,true);
            }catch(\Throwable $e){$s['status']='unavailable';}
            $this->save($s);return ['status'=>$s['status'],'slots'=>array_keys($s['slots']??[]),'downloads'=>$s['lastDownloads']??0];
        }finally{flock($lock,LOCK_UN);fclose($lock);}
    }
}
