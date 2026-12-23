const el=id=>document.getElementById(id), pretty=x=>JSON.stringify(x,null,2)
function add(parent,type,text,click){
  const node=document.createElement(type)
  node.textContent=text
  if(click)node.onclick=click
  parent.append(node)
  return node
}
function download(file,body){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([body]))
  a.download=file
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
async function send(op,id,name=el('person').value){
  const response=await fetch('/',{method:'POST',headers:{'Content-Type':'application/json'},
    body:pretty({op,id,name,token:el('key').value,revision:undefined,rev:el('revision').value,
      records:op==='assess'?el('records').value:undefined,repository:el('repo').value})})
  if(!response.ok)return alert(await response.text())
  if(op==='zip')return download(id+'.zip',await response.blob())
  if(op!=='view')return send('view')
  const data=await response.json()
  el('title').textContent='Regentic / '+data.project
  el('rules').textContent=pretty([data.policies,data.mappings])
  el('history').replaceChildren()
  el('ideas').replaceChildren()
  for(const {stale,...r} of data.history.reverse()){
    const block=add(el('history'),'article','')
    add(block,'b',stale?'STALE · Historical snapshot':'Reviewed snapshot')
    const heading='SYNTHETIC-POLICY / '+r.revision+' · '+r.findings[0].binding.evaluation_at
    add(block,'h3',heading)
    add(block,'p',Object.entries(r.counts).map(([k,v])=>v+' '+k).join('   ·   '))
    add(block,'button','JSON',()=>download(r.id+'.json',pretty(r)))
    let md='# '+heading+'\n\nSynthetic only. No certification.\n'
    for(const f of r.findings){
      const title=f.binding.control+' · Clause '+f.binding.clause+' / '+f.case+' — '+f.verdict
      const details=add(block,'details','')
      add(details,'summary',title)
      add(details,'p',f.binding.expected.description+' '+f.basis)
      add(details,'pre',pretty(f))
      md+='\n## '+title+'\n\n'+f.binding.expected.description+' '+f.basis+'\n'
      if(!stale&&f.verdict==='FAIL'&&f.binding.method==='retention-days')
        add(details,'button','Draft as owner',()=>send('draft',r.id,f.case))
    }
    add(block,'button','Markdown',()=>download(r.id+'.md',md+'\n## Review record\n\n    '+pretty(r).replaceAll('\n','\n    ')))
  }
  for(const d of data.drafts){
    const block=add(el('ideas'),'article',d.goal)
    add(block,'pre',pretty(d))
    add(block,'button',d.approved?'Download approved ZIP as owner':'Approve as independent reviewer',()=>send(d.approved?'zip':'approve',d.id))
  }
}
el('upload').onchange=async e=>el('records').value=await e.target.files[0].text()
el('load').onclick=()=>send('import')
el('evaluate').onclick=()=>send('assess')
send('view')
