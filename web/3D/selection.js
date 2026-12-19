(function(root){
  'use strict';
  function create(T,objects){
    const buildings=new Map();
    for(const mesh of objects)for(const part of mesh.userData.parts||[])buildings.set(part.model.id,{mesh,part});
    let current=null,group=null,version=-1;
    const fill=new T.MeshBasicMaterial({color:0xffb52e,transparent:true,opacity:.28,side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
    const line=new T.LineBasicMaterial({color:0xffb000,depthTest:false,depthWrite:false});
    function disposeGeometry(){if(!group)return;while(group.children.length){const child=group.children[0];child.geometry.dispose();group.remove(child);}}
    function clear(){disposeGeometry();if(group)group.parent?.remove(group);group=null;current=null;version=-1;}
    function update(visible=true){
      if(!group)return;group.visible=visible;if(!visible)return;
      const source=current.mesh.geometry.attributes.position;
      if(version===source.version)return;
      disposeGeometry();
      const geometry=new T.BufferGeometry(),{start,end}=current.part;
      geometry.setAttribute('position',new T.Float32BufferAttribute(source.array.slice(start*3,end*3),3));
      const surface=new T.Mesh(geometry,fill),outline=new T.LineSegments(new T.EdgesGeometry(geometry,25),line);
      surface.renderOrder=10;outline.renderOrder=11;group.add(surface,outline);version=source.version;
    }
    function select(id){clear();current=buildings.get(id)||null;if(!current)return;group=new T.Group();group.name='selected-building';group.userData.buildingId=id;current.mesh.add(group);update();}
    return {select,update,clear,dispose(){clear();fill.dispose();line.dispose();}};
  }
  const api={create};if(typeof module==='object')module.exports=api;else root.TownSelection=api;
})(typeof window==='object'?window:globalThis);
