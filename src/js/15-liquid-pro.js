/* Interações independentes da lógica financeira. */
function respostaInteligenciaLocal(texto) {
  const q=texto.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const renda=obterRendaTotal(), despesas=estado.despesas.reduce((s,d)=>s+Number(d.valor||0),0), saldo=renda-despesas;
  const moeda=formatarMoeda;
  if (/penden|receb|venda/.test(q)) {
    const extras=estado.entradas.filter(e=>!e.recebido).reduce((s,e)=>s+Number(e.valor||0),0);
    const vendas=estado.vendas.reduce((s,v)=>s+Math.max(0,Number(v.valorParcela||0)*(v.tipo==='vista'?1:Number(v.totalParcelas||0))-(v.recebimentos||[]).reduce((a,r)=>a+Number(r.valor||0),0)),0);
    return `Entradas pendentes: ${moeda(extras)}. Vendas a receber (todas as parcelas): ${moeda(vendas)}. Esses valores não integram a renda recebida do mês.`;
  }
  if (/meta/.test(q)) return estado.metas.length?estado.metas.map(m=>`${m.nome}: faltam ${moeda(Math.max(0,m.valorObjetivo-m.valorAtual))}.`).join('\n'):'Você ainda não cadastrou metas.';
  if (/cort|despesa|gasto/.test(q)) return estado.despesas.length?'Maiores despesas cadastradas:\n'+[...estado.despesas].sort((a,b)=>b.valor-a.valor).slice(0,5).map(d=>`${d.nome||d.descricao||'Despesa'}: ${moeda(d.valor)}`).join('\n')+'\nRevise quais são flexíveis antes de cortar.':'Nenhuma despesa cadastrada.';
  if (/saude|saldo|renda|invest|aporte|dispon|resumo/.test(q)) return `Renda registrada: ${moeda(renda)}. Despesas: ${moeda(despesas)}. Saldo orçamentário: ${moeda(saldo)}. ${renda>0?'Comprometimento: '+(100*despesas/renda).toFixed(1)+'%. ':''}Aporte mensal configurado: ${moeda(calcularAporteMensalAtual())}. O saldo não representa necessariamente o saldo bancário.`;
  return 'Modo local: posso consultar saúde financeira, saldo, despesas, metas e recebimentos pendentes. Para perguntas livres, simulações personalizadas ou alterações por conversa, conecte Gemini ou Groq nos Ajustes.';
}
function instalarCapsula(nav){
 const buttons=[...nav.querySelectorAll('button')]; if(!buttons.length)return;
 const bubble=document.createElement('span');bubble.className='liquid-capsule';bubble.setAttribute('aria-hidden','true');nav.prepend(bubble);nav.classList.add('liquid-interactive');
 let drag=null;const active=()=>buttons.find(b=>b.classList.contains('active'))||buttons[0];
 function place(b){if(!b||!nav.clientWidth)return;bubble.style.width=b.offsetWidth+'px';bubble.style.height=b.offsetHeight+'px';bubble.style.transform=`translate(${b.offsetLeft}px,${b.offsetTop}px)`;}
 function sync(){if(!drag)place(active());}
 new MutationObserver(sync).observe(nav,{subtree:true,attributes:true,attributeFilter:['class']});new ResizeObserver(sync).observe(nav);sync();
 const nearest=x=>buttons.reduce((a,b)=>Math.abs(b.getBoundingClientRect().left+b.offsetWidth/2-x)<Math.abs(a.getBoundingClientRect().left+a.offsetWidth/2-x)?b:a);
 nav.addEventListener('pointerdown',e=>{if(e.button!==0||!e.target.closest('button'))return;drag={id:e.pointerId,x:e.clientX,moved:false};});
 nav.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;if(Math.abs(e.clientX-drag.x)>6&&!drag.moved){drag.moved=true;nav.setPointerCapture(e.pointerId);nav.classList.add('liquid-dragging');}if(drag.moved){const r=nav.getBoundingClientRect(),b=nearest(e.clientX),x=Math.max(buttons[0].offsetLeft,Math.min(buttons.at(-1).offsetLeft,e.clientX-r.left-b.offsetWidth/2));bubble.style.width=b.offsetWidth+'px';bubble.style.transform=`translate(${x}px,${b.offsetTop}px) scale(1.035)`;}});
 nav.addEventListener('pointerup',e=>{if(!drag)return;const moved=drag.moved;drag=null;nav.classList.remove('liquid-dragging');if(moved){nearest(e.clientX).click();sync();const stop=ev=>{ev.preventDefault();ev.stopImmediatePropagation();};nav.addEventListener('click',stop,{capture:true,once:true});setTimeout(()=>nav.removeEventListener('click',stop,true),0);}else sync();});
 nav.addEventListener('pointercancel',()=>{drag=null;nav.classList.remove('liquid-dragging');sync();});
}
window.addEventListener('DOMContentLoaded',()=>{
 document.querySelectorAll('.tabnav,.planning-switch').forEach(instalarCapsula);
 const privacy=document.getElementById('privacyToggle');const apply=()=>{const on=localStorage.getItem('cofrinho_privacy')==='1';document.body.classList.toggle('privacy-mode',on);privacy.setAttribute('aria-pressed',String(on));privacy.title=on?'Mostrar valores':'Ocultar valores';privacy.innerHTML=`<i class="fa-solid fa-eye${on?'-slash':''}"></i>`;};privacy.addEventListener('click',()=>{localStorage.setItem('cofrinho_privacy',document.body.classList.contains('privacy-mode')?'0':'1');apply();});apply();
 const closes={modalEditar:fecharModalEdicao,modalEditarVenda:fecharModalEdicaoVenda,modalExportar:fecharModalExportar,modalConfirmar:fecharModalConfirmar,modalEditarMeta:fecharModalEditarMeta,modalHistoricoMeta:fecharModalHistoricoMeta};
 for(const [id,close] of Object.entries(closes)){const box=document.querySelector('#'+id+' .modal-box');const handle=document.createElement('button');handle.type='button';handle.className='sheet-handle';handle.setAttribute('aria-label','Fechar painel');box.prepend(handle);let start=null;handle.addEventListener('click',close);handle.addEventListener('pointerdown',e=>{start=e.clientY;handle.setPointerCapture(e.pointerId);});handle.addEventListener('pointermove',e=>{if(start!==null)box.style.transform=`translateY(${Math.max(0,e.clientY-start)}px)`;});handle.addEventListener('pointerup',e=>{if(start!==null&&e.clientY-start>70)close();start=null;box.style.transform='';});handle.addEventListener('pointercancel',()=>{start=null;box.style.transform='';});}
 document.addEventListener('click',e=>{if(e.target.closest('#modalConfirmarBtn')&&navigator.vibrate)navigator.vibrate(12);});
 if('serviceWorker' in navigator && /^https?:$/.test(location.protocol))navigator.serviceWorker.register('./sw.js').catch(()=>{});
});
