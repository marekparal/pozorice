<?php
declare(strict_types=1);
namespace Pozorice;
final class PozoriceTransit
{
    public const STALE=360, EXPIRE=900;
    public function __construct(private string $directory) {}
    public function transact(callable $change): array
    {
        if(!is_dir($this->directory)&&!mkdir($this->directory,0700,true)&&!is_dir($this->directory))throw new \RuntimeException('cache');
        $lock=fopen($this->directory.'/state.lock','c');if(!$lock||!flock($lock,LOCK_EX))throw new \RuntimeException('lock');$temp=null;
        try{$path=$this->directory.'/state.json';$state=is_file($path)?json_decode((string)file_get_contents($path),true,32,JSON_THROW_ON_ERROR):[];$result=$change($state);$temp=tempnam($this->directory,'state-');
            if($temp===false||file_put_contents($temp,json_encode($state,JSON_THROW_ON_ERROR),LOCK_EX)===false||!rename($temp,$path))throw new \RuntimeException('write');return $result;
        }finally{if($temp&&is_file($temp))unlink($temp);flock($lock,LOCK_UN);fclose($lock);}
    }
    public static function viewer(array &$s,int $now): array
    {
        $s['demandUntil']=$now+90;$vehicles=[];foreach($s['vehicles']??[] as $v){$age=$now-$v['updatedAt'];if($age>=-30&&$age<self::EXPIRE)$vehicles[]=$v+['stale'=>$age>self::STALE];}
        $received=$s['receivedAt']??0;
        return ['serverTime'=>$now,'receivedAt'=>$received,'status'=>!$received?'waiting':($now-$received>self::STALE?'stale':'live'),'refreshDue'=>(!$received||$now-$received>=300)&&($s['nextAttempt']??0)<=$now,'nextAttempt'=>$s['nextAttempt']??0,'staleAfter'=>self::STALE,'hideAfter'=>self::EXPIRE,'sourceInterval'=>300,'vehicles'=>$vehicles];
    }
    public static function begin(array &$s,int $now): array
    {
        if(($s['demandUntil']??0)<=$now)return ['status'=>'idle'];if(($s['nextAttempt']??0)>$now)return ['status'=>'throttled'];
        $s['nextAttempt']=$now+300;return ['status'=>'collect']; // Persist before opening a socket, also survives a crash.
    }
    public static function normalize(array $message,int $now): ?array
    {
        $a=$message['attributes']??null;if(!is_array($a)||!isset($a['ID'])||!is_numeric($a['ID']))return null;
        $id=(string)$a['ID'];if(!preg_match('/^[0-9]{1,12}$/D',$id))return null;
        foreach(['Lat','Lng','TimeUpdated'] as $k)if(!isset($a[$k])||!is_numeric($a[$k])||!is_finite((float)$a[$k]))return null;
        $updated=(int)floor((float)$a['TimeUpdated']/1000);
        if($updated>$now+30)return null;
        if((int)($a['VType']??0)!==3||in_array($a['IsInactive']??false,[true,1,'1','true'],true)||$a['Lat']<49.19||$a['Lat']>49.235||$a['Lng']<16.755||$a['Lng']>16.83||$updated<$now-self::EXPIRE)return ['id'=>$id,'remove'=>true,'updatedAt'=>$updated];
        return ['id'=>$id,'lat'=>(float)$a['Lat'],'lon'=>(float)$a['Lng'],'bearing'=>is_numeric($a['Bearing']??null)&&is_finite((float)$a['Bearing'])?(float)$a['Bearing']:0,'updatedAt'=>$updated,'line'=>mb_substr((string)($a['LineName']??''),0,16),'delaySeconds'=>isset($a['Delay'])&&is_numeric($a['Delay'])&&is_finite((float)$a['Delay'])&&$a['Delay']>=-10&&$a['Delay']<=120?(int)round((float)$a['Delay']*60):null,'routeId'=>isset($a['RouteID'])&&is_numeric($a['RouteID'])?(int)$a['RouteID']:null,'lastStopId'=>isset($a['LastStopID'])&&is_numeric($a['LastStopID'])?(int)$a['LastStopID']:null];
    }
    public function run(callable $collect): array
    {
        $this->transact(fn(&$s)=>[]);$lock=fopen($this->directory.'/run.lock','c');if(!$lock)throw new \RuntimeException('lock');
        if(!flock($lock,LOCK_EX|LOCK_NB)){fclose($lock);return ['status'=>'busy'];}
        try{$start=$this->transact(fn(&$s)=>self::begin($s,time()));if($start['status']!=='collect')return $start;
            try{$known=$this->transact(fn(&$s)=>array_column($s['vehicles']??[],'id'));$snapshot=$collect($known);if(!isset($snapshot['vehicles'],$snapshot['receivedAt'])||!is_array($snapshot['vehicles'])||count($snapshot['vehicles'])>100)throw new \RuntimeException('snapshot');
                $count=$this->transact(function(&$s)use($snapshot){$s['vehicles']=self::merge($s['vehicles']??[],$snapshot,time());$s['receivedAt']=$snapshot['receivedAt'];$s['failures']=0;return ['count'=>count($s['vehicles'])];});return ['status'=>'updated','count'=>$count['count']];
            }catch(\Throwable $e){$this->transact(function(&$s){$s['failures']=min(3,($s['failures']??0)+1);$s['nextAttempt']=time()+min(1200,300*2**($s['failures']-1));return [];});return ['status'=>'retry'];}
        }finally{flock($lock,LOCK_UN);fclose($lock);}
    }
    /** The short stream subscription is a batch of updates, not a complete fleet snapshot. */
    public static function merge(array $previous,array $snapshot,int $now): array
    {
        $vehicles=[];
        foreach(array_merge($previous,$snapshot['vehicles']) as $v){
            if($v['updatedAt']>$now+30||$now-$v['updatedAt']>=self::EXPIRE)continue;
            if(!isset($vehicles[$v['id']])||$v['updatedAt']>=$vehicles[$v['id']]['updatedAt'])$vehicles[$v['id']]=$v;
        }
        foreach($snapshot['removed']??[] as $v)if(isset($vehicles[$v['id']])&&$v['updatedAt']>=$vehicles[$v['id']]['updatedAt'])unset($vehicles[$v['id']]);
        usort($vehicles,static fn($a,$b)=>$b['updatedAt']<=>$a['updatedAt']);
        return array_slice($vehicles,0,100);
    }
}
