(function(root){
  'use strict';
  function create({onData,onError,enabled=()=>true,fetchFn=fetch,documentRef=document,now=Date.now,setTimer=setTimeout,clearTimer=clearTimeout}){
    let timer=null,controller=null,refreshController=null,refreshNextAt=0,stopped=false,failures=0,nextAt=0,generation=0;
    function cancel(){generation++;clearTimer(timer);timer=null;controller?.abort();controller=null;refreshController?.abort();refreshController=null;}
    function queue(){clearTimer(timer);if(!stopped&&!documentRef.hidden&&enabled())timer=setTimer(poll,Math.max(0,nextAt-now()));}
    async function warm(data){
      if(!data.refreshDue||refreshController||now()<refreshNextAt||stopped||documentRef.hidden||!enabled())return;
      const request=new AbortController();refreshController=request;refreshNextAt=now()+300000;
      const timeout=setTimer(()=>request.abort(),50000);
      try{
        const r=await fetchFn('../api/transit.php',{method:'POST',cache:'no-store',signal:request.signal});
        if(!r.ok)throw Error('refresh');const result=await r.json();
        if(refreshController===request&&result.status==='updated'){nextAt=now();queue();}
      }catch(e){/* GET polling keeps cached positions; shared server backoff controls retries. */}
      finally{clearTimer(timeout);if(refreshController===request)refreshController=null;}
    }
    async function poll(){
      if(stopped||documentRef.hidden||!enabled()||controller)return;
      const mine=++generation;controller=new AbortController();const requestController=controller;const timeout=setTimer(()=>requestController.abort(),8000);
      try{
        const r=await fetchFn('../api/transit.php',{cache:'no-store',signal:controller.signal});if(!r.ok)throw Error('unavailable');const data=await r.json();
        if(!Array.isArray(data.vehicles)||!Number.isFinite(data.serverTime))throw Error('contract');
        if(mine!==generation)return;failures=0;nextAt=now()+30000;onData(data);void warm(data);
      }catch(e){if(mine!==generation)return;failures=Math.min(5,failures+1);nextAt=now()+Math.min(300000,30000*2**(failures-1));onError();}
      finally{clearTimer(timeout);if(mine===generation){controller=null;queue();}}
    }
    function refresh(){if(documentRef.hidden||!enabled()){cancel();return;}queue();}
    documentRef.addEventListener('visibilitychange',refresh);queue();
    return {refresh,stop(){stopped=true;cancel();documentRef.removeEventListener('visibilitychange',refresh);}};
  }
  const api={create};if(typeof module==='object')module.exports=api;else root.TownTransitClient=api;
})(typeof window==='object'?window:globalThis);
