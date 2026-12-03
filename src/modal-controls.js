export function bindModalControls(modal){
  modal.addEventListener('click',event=>{
    if(event.target.closest('[data-action="close-modal"]')){event.preventDefault();event.stopPropagation();modal.close();return;}
    if(event.target!==modal)return;
    const rect=modal.getBoundingClientRect();
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)modal.close();
  });
}

export function bindOpeningCardPreview(modal,preview){
  const title=preview.querySelector('h2'),image=preview.querySelector('img');
  const openingKinds=new Set(['opening-choice','expansion-choice','opening-profiles']);
  bindModalControls(preview);
  modal.addEventListener('contextmenu',event=>{
    if(!modal.open||!openingKinds.has(modal.dataset.kind)||preview.open)return;
    const option=event.target.closest('button,label');
    const card=event.target.closest('img')||option?.querySelector('img');
    const source=card?.currentSrc||card?.getAttribute('src');
    if(!source)return;
    event.preventDefault();
    title.textContent=card.alt.trim()||option?.querySelector('strong')?.textContent.trim()||'卡牌详情';
    image.src=source;
    preview.showModal();
  });
  modal.addEventListener('close',()=>{if(!modal.open&&preview.open)preview.close();});
  preview.addEventListener('close',()=>{if(!preview.open)image.removeAttribute('src');});
}
