"""Styles and script shared by the offline review forms. Results stay in the reviewer's browser until exported."""
STYLE = """body{margin:0;background:#f4f4f0;font:16px/1.6 system-ui,"Noto Sans TC",sans-serif;color:#222}main{max-width:860px;margin:auto;padding:20px}
.bar{position:sticky;top:0;z-index:2;display:flex;flex-wrap:wrap;gap:12px;align-items:center;padding:10px 20px;background:#fff;border-bottom:1px solid #bbb}button,select{font:inherit;min-height:40px;padding:4px 14px}
.card{margin:18px 0;padding:16px;background:#fff;border:1px solid #bbb;border-radius:6px}.card h3{margin:0;font-size:18px}.meta{margin:4px 0 12px;font-size:14px;color:#444}
.examples{display:grid;gap:14px}.examples>div{box-sizing:border-box;max-width:200mm;min-width:0;border:1px solid #ddd;padding:8px;overflow-x:auto}.examples .math-page{width:auto;height:auto;margin:0;padding:0;border:0;display:block}
fieldset{margin:12px 0 0;border:1px solid #bbb}fieldset label{display:inline-block;margin:4px 14px 4px 0;min-height:32px}textarea{box-sizing:border-box;width:100%;min-height:52px;font:inherit}.first{color:#8a3000;font-weight:700}
@media print{.bar{position:static}.bar button,.bar select{display:none}.card{break-inside:avoid}}"""
SCRIPT = r"""const key=document.body.dataset.key,cards=[...document.querySelectorAll('.card')];
let saved={};try{saved=JSON.parse(localStorage.getItem(key))||{}}catch{}
const read=c=>({result:c.querySelector('input[type=radio]:checked')?.value||'',level:c.querySelector('select').value,note:c.querySelector('textarea').value});
const count=()=>{document.querySelector('#done').textContent=cards.filter(c=>read(c).result).length+'／'+cards.length};
for(const c of cards){const s=saved[c.id];if(s){const r=c.querySelector(`input[value="${s.result}"]`);if(r)r.checked=true;c.querySelector('select').value=s.level;c.querySelector('textarea').value=s.note}
c.addEventListener('input',()=>{saved[c.id]=read(c);try{localStorage.setItem(key,JSON.stringify(saved))}catch{}count()})}count();
const who=document.querySelector('#who');try{who.value=localStorage.getItem(key+'-who')||''}catch{}who.onchange=()=>{try{localStorage.setItem(key+'-who',who.value)}catch{}};
document.querySelector('#show').onchange=e=>cards.forEach(c=>c.hidden=e.target.value==='first'&&!c.dataset.first||e.target.value==='open'&&!!read(c).result);
document.querySelector('#save').onclick=()=>{const q=v=>'"'+String(v).replace(/^[=+\-@]/,"'$&").replaceAll('"','""')+'"';
const rows=[['編號','內容版本','審查者身分','結果','難度','意見','AI 審查（不算老師審查）'],...cards.map(c=>{const r=read(c);return[c.id,c.dataset.version||'',who.value,r.result,r.level,r.note,c.dataset.ai||'']})];const a=document.createElement('a');
a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(q).join(',')).join('\r\n')],{type:'text/csv'}));a.download=key+'.csv';a.click()};"""
WHO = '<label>我是 <select id="who"><option value="">請選</option><option>老師</option><option>家長</option></select></label>'
