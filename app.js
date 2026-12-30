"use strict";

const catalogueReady = Boolean(window.PARUS);
const {categories, products: catalogueProducts} = window.PARUS || {categories:[], products:[]};
const products = catalogueProducts.filter(p=>p.status!=="draft");
const infoSections = new Map([
  ["company", "О компании"], ["delivery", "Доставка и самовывоз"],
  ["documents", "Документы"], ["contacts", "Контакты"],
]);
const titleDescription = document.querySelector('meta[name="description"]');
const defaultDescription = titleDescription?.content || "";
let publicSiteContent = null;
const catById = new Map(categories.map(x => [x.id, x]));
const byId = new Map(products.map(x => [x.id, x]));
const $ = selector => document.querySelector(selector);
const page = $("#page");
const demoCatalogue=products.some(p=>p.status==="demo");
$(".preview-note").hidden=!demoCatalogue;
const catalogMenu = $("#catalog-menu");
const search = $("#catalog-search");
const cartKey = "parus.basket.v1";
const draftKey = "parus.rfq-draft.v1";
let layout = saved("parus.layout", "list");
let sort = saved("parus.sort", "catalog");
let draft = saved(draftKey, {});
let busy = false;
const offline = location.protocol === "file:" || document.documentElement.hasAttribute("data-static");
const pickedSize = new Map();
let cart = readCart();

const lists = {
  favorites: {label:"Избранное", icon:"heart"},
  compare: {label:"Сравнение", icon:"bars"},
};
function readList(name) {
  const rows=saved("parus."+name,[]);
  return new Set(Array.isArray(rows)?rows.filter(id=>byId.has(id)):[]);
}
for(const name of Object.keys(lists)) lists[name].items=readList(name);
function selectionCounts(view) {
  for(const [name,{label,items}] of Object.entries(lists)) {
    const badge=$("#"+name+"-count");
    badge.hidden=!items.size;
    badge.textContent=items.size;
    badge.parentElement.setAttribute("aria-label",label+", "+num(items.size));
  }
  for(const a of $(".shop-actions").children) {
    if(a.hash==="#/"+view) a.setAttribute("aria-current","page");
    else a.removeAttribute("aria-current");
  }
}
function productTools(p) {
  return '<div class="product-tools">'+Object.entries(lists).map(([name,list])=>
    '<button type="button" data-list="'+name+'" data-product="'+p.id+'" aria-pressed="'+list.items.has(p.id)+
    '" aria-label="'+list.label+' — '+esc(p.name)+'" title="'+list.label+'">'+icon(list.icon)+'</button>'
  ).join("")+'</div>';
}
function selectionPage(view,title) {
  const rows=[...lists[view].items].map(id=>byId.get(id));
  const heading=crumb([[title]])+'<div class="page-title"><h1>'+title+'</h1></div>';
  if(!rows.length) return heading+'<div class="empty"><p>'+(view==="compare"?
    "Отметьте товары значком сравнения, чтобы сопоставить характеристики.":"Нажмите на сердечко у товара, чтобы сохранить его здесь.")+
    '</p><a class="btn primary" href="#catalog">Перейти в каталог</a></div>';
  if(view==="favorites") return heading+'<div class="items">'+rows.map(p=>itemCard(p))+'</div>';
  const labels=[...new Set(rows.flatMap(p=>p.spec.map(([k])=>k)))];
  const row=(label,cell)=>'<tr><th scope="row">'+esc(label)+'</th>'+rows.map(p=>'<td>'+cell(p)+'</td>').join("")+'</tr>';
  return heading+'<div class="comparison" role="region" aria-label="Сравнение товаров" tabindex="0"><table><thead><tr><th scope="col">Товары</th>'+
    rows.map(p=>'<th scope="col">'+productTools(p)+'<a href="'+productUrl(p)+'">'+photo(p.photo)+esc(p.name)+'</a></th>').join("")+
    '</tr></thead><tbody>'+row("Группа",p=>esc(p.type))+row("Размеры",p=>esc(p.sizes?.join(", ")||"—"))+
    labels.map(k=>row(k,p=>esc(p.spec.find(([label])=>label===k)?.[1]??"—"))).join("")+
    row("Цена по запросу",p=>'<div data-action="'+p.id+'">'+action(p)+'</div>')+'</tbody></table></div>';
}
document.addEventListener("click",e=>{
  const button=e.target.closest("[data-list]");
  if(!button) return;
  const {list:name,product:id}=button.dataset, list=lists[name];
  if(!list || !byId.has(id)) return;
  list.items=readList(name);
  const add=!list.items.delete(id);
  if(add) list.items.add(id);
  save("parus."+name,[...list.items]);
  const {view}=route();
  if(view===name) {
    render();
    (page.querySelector('[data-list="'+name+'"]')||page.querySelector(".btn"))?.focus({preventScroll:true});
  } else {
    for(const node of document.querySelectorAll('[data-list="'+name+'"][data-product="'+id+'"]'))
      node.setAttribute("aria-pressed",String(add));
    selectionCounts(view);
  }
  $("#announce").textContent=byId.get(id).name+(add?" добавлено в «":" удалено из «")+list.label+"»";
});
window.addEventListener("storage",e=>{
  for(const name of Object.keys(lists)) if(e.key==="parus."+name || !e.key) {
    lists[name].items=readList(name);
    if(route().view===name) render();
    else {
      for(const node of document.querySelectorAll('[data-list="'+name+'"]'))
        node.setAttribute("aria-pressed",String(lists[name].items.has(node.dataset.product)));
      selectionCounts(route().view);
    }
  }
});

const shelf=$("#shelf-items");
function shelfSelection(items) {
  const ranked=items.filter(p=>p.status==="published" && p.salesRank).sort((a,b)=>a.salesRank-b.salesRank);
  if(ranked.length) return {title:"Чаще покупают",rows:ranked};
  // Rotate categories and avoid repeating photographs in the editorial selection.
  const seen=new Set(), groups=new Map();
  for(const p of items) {
    if(seen.has(p.photo)) continue;
    seen.add(p.photo);
    if(!groups.has(p.category)) groups.set(p.category,[]);
    groups.get(p.category).push(p);
  }
  const rows=[];
  for(let i=0;i<seen.size && rows.length<14;i++)
    for(const group of groups.values()) if(group[i] && rows.length<14) rows.push(group[i]);
  return {title:"Подборка для флота",rows};
}
function renderShelf() {
  const {title,rows}=shelfSelection(products);
  $("#shelf").hidden=!rows.length;
  $("#shelf-title").textContent=title;
  shelf.innerHTML=rows.map(p=>'<article class="shelf-card">'+productTools(p)+
    '<a href="'+productUrl(p)+'">'+photo(p.photo)+'<h3>'+esc(p.name)+'</h3></a>'+
    '<strong>Цена по запросу</strong>'+
    (p.sizes?.length?'<a class="btn pick-size" href="'+productUrl(p)+'">Выбрать размер</a>':
      '<div data-action="'+p.id+'">'+action(p)+'</div>')+'</article>').join("");
  requestAnimationFrame(updateShelfControls);
}
function updateShelfControls() {
  const end=shelf.scrollWidth-shelf.clientWidth;
  for(const button of document.querySelectorAll("[data-slide]")) {
    button.hidden=end<2;
    button.disabled=button.dataset.slide==="-1"?shelf.scrollLeft<=1:shelf.scrollLeft>=end-1;
  }
}
new ResizeObserver(updateShelfControls).observe(shelf);
shelf.addEventListener("scroll",updateShelfControls);
for(const button of document.querySelectorAll("[data-slide]")) button.onclick=()=>{
  if(shelf.children.length<2) return;
  const stride=shelf.children[1].offsetLeft-shelf.children[0].offsetLeft;
  const count=Math.max(1,Math.round(shelf.clientWidth/stride)-1);
  shelf.scrollBy({left:Number(button.dataset.slide)*count*stride});
};
const bulletins=[...document.querySelectorAll(".bulletin")];
for(const button of document.querySelectorAll("[data-news]")) button.onclick=()=>{
  const i=(bulletins.findIndex(item=>!item.hidden)+Number(button.dataset.news)+bulletins.length)%bulletins.length;
  bulletins.forEach((item,n)=>item.hidden=n!==i);
  $("#news-counter").textContent=(i+1)+" / "+bulletins.length;
};


// Keep the live harbor illustration and the configured first banner intact.
const hero = document.querySelector(".hero");
const heroTitle = hero.querySelector("[data-banner-title]");
const heroDescription = hero.querySelector("[data-banner-description]");
const heroLink = hero.querySelector("[data-banner-link]");
const heroDots = [...hero.querySelectorAll("[data-hero-index]")];
const extraHeroSlides = [
  {title:"Такелаж для флота", description:"Выберите судовой такелаж в каталоге.", button:"Смотреть такелаж", href:"#/catalog/rigging", image:"rigging"},
  {title:"Доставка и самовывоз", description:"Узнайте, как получить заказ во Владивостоке или другом городе.", button:"Условия доставки", href:"#/delivery", image:"delivery"},
];
let heroIndex = 0, firstHeroSlide;
function showHeroSlide(index) {
  if(heroIndex===0) firstHeroSlide = {
    title:[...heroTitle.childNodes].map(node=>node.cloneNode(true)),
    description:[...heroDescription.childNodes].map(node=>node.cloneNode(true)),
    button:heroLink.textContent, href:heroLink.getAttribute("href"),
    image:hero.dataset.bannerImage, custom:hero.hasAttribute("data-banner-custom"),
  };
  heroIndex=(index+heroDots.length)%heroDots.length;
  const slide=heroIndex===0?firstHeroSlide:extraHeroSlides[heroIndex-1];
  if(heroIndex===0) {
    heroTitle.replaceChildren(...slide.title.map(node=>node.cloneNode(true)));
    heroDescription.replaceChildren(...slide.description.map(node=>node.cloneNode(true)));
  } else {
    heroTitle.textContent=slide.title;
    heroDescription.textContent=slide.description;
  }
  heroLink.textContent=slide.button;
  heroLink.setAttribute("href",slide.href);
  hero.dataset.bannerImage=slide.image;
  hero.toggleAttribute("data-banner-custom",Boolean(slide.custom));
  heroDots.forEach((dot,n)=>{if(n===heroIndex)dot.setAttribute("aria-current","true");else dot.removeAttribute("aria-current");});
  hero.querySelector("[data-hero-status]").textContent=(heroIndex+1)+" из "+heroDots.length+": "+heroTitle.textContent;
}
for(const button of hero.querySelectorAll("[data-hero-step]"))
  button.onclick=()=>showHeroSlide(heroIndex+Number(button.dataset.heroStep));
heroDots.forEach(dot=>dot.onclick=()=>showHeroSlide(Number(dot.dataset.heroIndex)));
hero.querySelector(".hero-controls").addEventListener("keydown",event=>{
  if(event.key==="ArrowLeft"||event.key==="ArrowRight") {
    event.preventDefault();
    showHeroSlide(heroIndex+(event.key==="ArrowLeft"?-1:1));
    heroDots[heroIndex].focus();
  }
});

function saved(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}
function lineKey(id,size) {return size ? id+"~"+encodeURIComponent(size) : id;}
function cartLine(key) {
  const split=key.indexOf("~"), id=split<0?key:key.slice(0,split), p=byId.get(id);
  if(!p) return null;
  let size="";try{if(split>=0)size=decodeURIComponent(key.slice(split+1));}catch{return null;}
  if(key!==lineKey(id,size) || (p.sizes?.length ? !p.sizes.includes(size) : size)) return null;
  return {p,size};
}
function readCart() {
  const stored = saved(cartKey, {});
  return Object.fromEntries(Object.entries(stored).filter(([id, q]) => cartLine(id) && Number.isInteger(q) && q > 0 && q <= 9999));
}
function esc(v) {
  return String(v).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}
function icon(name) { return '<svg class="ico" aria-hidden="true"><use href="#'+name+'"/></svg>'; }
function link(href, label) { return '<a href="'+esc(href)+'">'+esc(label)+'</a>'; }
function num(n, forms = ["товар","товара","товаров"]) {
  const m = n % 100;
  return n+" "+forms[m >= 11 && m <= 14 ? 2 : n%10 === 1 ? 0 : n%10 >= 2 && n%10 <= 4 ? 1 : 2];
}
function photo(id, cls = "") {
  const source = /^uploaded-[0-9a-f-]{36}$/.test(id) ? "/product-media/" + id : (offline?"":"/") + "assets/" + encodeURIComponent(id) + ".webp";
  return '<img class="'+esc(cls)+'" src="'+esc(source)+'" alt="" decoding="sync">';
}
function categoryUrl(c, type = "") { return (offline?"#":"")+"/catalog/"+c.id+(type ? "?type="+encodeURIComponent(type) : ""); }
function productUrl(p) { return (offline?"#":"")+"/product/"+p.id; }
function route() {
  const hash=location.hash.slice(1);
  const pathDirect=!offline && location.pathname!=="/" && location.pathname!=="/index.html";
  const [path,query]=hash.startsWith("/")||!pathDirect ? hash.split("?") : [location.pathname,location.search.slice(1)];
  const parts = path.replace(/\/$/,"").split("/");
  const view=pathDirect && parts.length>3 ? "missing" : parts[1] || "home";
  return {view, id: parts[2], params: new URLSearchParams(query || ""), anchor: path};
}
function crumb(items) {
  return '<nav class="crumb" aria-label="Хлебные крошки">'+link(offline?"#/":"/","Главная")+items.map((x,i) => '<i aria-hidden="true">/</i>'+(i===items.length-1 ? '<span aria-current="page">'+esc(x[0])+'</span>' : link(x[1], x[0]))).join("")+'</nav>';
}
function setSiteMeta(view, fallback) {
  const entry = publicSiteContent?.seo?.[view];
  if(entry?.title || fallback) document.title = entry?.title || fallback;
  if(titleDescription) titleDescription.content = entry?.description ?? defaultDescription;
}
function applyHomeBanner(root, banner) {
  const promo = root.querySelector("#promos");
  if(!promo || !banner || typeof banner.enabled !== "boolean") return;
  const destinations = new Map([
    ["catalog","#catalog"],["delivery","/delivery"],["contacts","/contacts"],["documents","/documents"],
  ]);
  const title = root.querySelector("[data-banner-title]");
  const description = promo.querySelector("[data-banner-description]");
  const link = promo.querySelector("[data-banner-link]");
  const image = promo.querySelector("[data-banner-image]");
  promo.hidden = !banner.enabled;
  const wasHidden = title.classList.contains("sr-only");
  title.classList.toggle("sr-only",!banner.enabled);
  if(!banner.enabled) {
    title.textContent = "Судовое снабжение";
    promo.before(title);
  } else {
    if(wasHidden) promo.querySelector(".hero-copy").prepend(title);
    if(banner.title !== "Судовое\nснабжение") title.textContent = banner.title;
    else if(wasHidden) title.replaceChildren("Судовое",root.createElement("br"),"снабжение");
  }
  // Keep the default responsive line breaks intact; custom text is always plain text.
  if(banner.description !== "Такелаж и оборудование для флота с доставкой по России.") description.textContent = banner.description;
  if(typeof banner.button === "string") link.textContent = banner.button;
  link.setAttribute("href",destinations.get(banner.destination) || "#catalog");
  image.dataset.bannerImage = ["harbor","rigging","chain","deck","none"].includes(banner.image) ? banner.image : "rigging";
  image.toggleAttribute("data-banner-custom", banner.title !== "Судовое\nснабжение" ||
    banner.description !== "Такелаж и оборудование для флота с доставкой по России.");
}
function applyPublicContent(root, data) {
  applyHomeBanner(root, data.banner);
  const get = path => path.split(".").reduce((object,key) => object?.[key], data);
  for(const node of root.querySelectorAll("[data-content]")) {
    const text = get(node.dataset.content);
    if(typeof text === "string") node.textContent = text;
  }
  for(const node of root.querySelectorAll("[data-contact-href]")) {
    const key = node.dataset.contactHref;
    const text = get(key);
    if(typeof text !== "string") continue;
    if(key === "contacts.email") {
      const email = encodeURIComponent(text).replace(/%40/g,"@");
      node.setAttribute("href","mailto:"+email+(node.dataset.emailSubject?"?subject="+encodeURIComponent(node.dataset.emailSubject):""));
    } else if(key === "contacts.telegram" || key === "contacts.max") {
      node.hidden = !text;
      if(key==="contacts.max") node.closest("[data-max-container]")?.toggleAttribute("hidden",!text);
      if(text) node.setAttribute("href",text);
      else node.removeAttribute("href");
    } else node.setAttribute("href","tel:"+text.replace(/[^+\d]/g,""));
  }
  for(const box of root.querySelectorAll("[data-document-list]")) {
    const links = Array.isArray(data.documents?.links) ? data.documents.links : [];
    const list = box.querySelector("ul");
    list.replaceChildren();
    box.hidden = !links.length;
    for(const entry of links) {
      const item = document.createElement("li"), anchor = document.createElement("a");
      anchor.textContent = entry.label;
      anchor.href = entry.url;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      item.append(anchor);list.append(item);
    }
  }
}
function countBadge() {
  const n = Object.keys(cart).length;
  $("#cart-count").textContent = n;
  $("#cart-count").hidden = !n;
  $(".head-request").setAttribute("aria-label","Корзина, "+num(n,["позиция","позиции","позиций"]));
}
function stepper(p,key=p.id) {
  return '<div class="stepper" role="group" aria-label="Количество, '+esc(p.name)+'"><button type="button" data-minus="'+esc(key)+'" aria-label="Уменьшить количество">−</button><input type="text" inputmode="numeric" pattern="[0-9]*" data-qty="'+esc(key)+'" value="'+cart[key]+'" aria-label="Количество в '+esc(p.unit)+'"><button type="button" data-plus="'+esc(key)+'" aria-label="Увеличить количество" '+(cart[key]>=9999?"disabled":"")+'>+</button></div>';
}
function purchaseButton(p) {
  const key=lineKey(p.id,pickedSize.get(p.id));
  return cart[key] ? stepper(p,key) : '<button type="button" class="btn primary" data-add="'+esc(p.id)+'">'+icon("cart")+'В корзину</button>';
}
function selectField(label, attrs, options, value, className = '') {
  const items = options.map(([key,text]) => '<option value="'+esc(key)+'"'+(value===key?' selected':'')+'>'+esc(text)+'</option>').join('');
  return '<label class="select-field'+(className?' '+className:'')+'">'+esc(label)+'<select '+attrs+'>'+items+'</select></label>';
}
function action(p) {
  const chosen=pickedSize.get(p.id)||"";
  const sizes=p.sizes?.length ? selectField('Размер','required data-size-for="'+esc(p.id)+'"',[['','Выберите'],...p.sizes.map(size=>[size,size])],chosen,'size-choice') : '';
  return sizes+'<div data-purchase>'+purchaseButton(p)+'</div>';
}
function specs(p) {
  return '<dl class="props">'+p.spec.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join("")+'</dl>';
}
function productArticle(p) {
  return '<p class="product-article">Артикул: '+esc(p.code?.trim()||'не указан')+'</p>';
}
function itemCard(p, preview) {

  return '<article class="item"><a class="item-photo" href="'+productUrl(p)+'" tabindex="-1" aria-hidden="true">'+photo(p.photo)+'</a><div class="item-body"><h3>'+link(productUrl(p),p.name)+'</h3>'+productArticle(p)+specs(p)+'</div><div class="item-buy">'+productTools(p)+'<strong>Цена по запросу</strong><div data-action="'+p.id+'">'+action(p)+'</div></div></article>';
}
function categoryCard(label, count, image, href, selected = false) {
  const current = selected ? ' aria-current="true"' : '';
  return `<a class="category-card" href="${esc(href)}"${current}>
    <span class="category-label">${esc(label)}</span>
    <span class="category-count">${num(count)}</span>
    <span class="category-art">${photo(image)}</span>
  </a>`;
}
function renderHome() {
  renderShelf();
  const cards = categories.map(c => {
    const count = products.filter(p => p.category === c.id).length;
    return categoryCard(c.name, count, c.photo||c.id, categoryUrl(c));
  });
  if(catalogueReady) $("#catalog-results").innerHTML = '<div class="category-grid">'+cards.join("")+'</div>';
  else $("#catalog-results").textContent = "Каталог временно недоступен. Обновите страницу.";
  const featured=products.filter(p=>p.original);
  $("#featured").hidden=!featured.length;
  $("#featured-products").innerHTML = featured.map(itemCard).join("");
}
function navigation() {
  $("#quick-links").innerHTML = categories.map(c=>link(categoryUrl(c),c.short)).join("");
  $("#catalog-toggle").disabled = !categories.length;
  catalogMenu.innerHTML = '<div class="menu-list">'+categories.map(c=>
    '<button type="button" class="menu-category" data-group="'+c.id+'" aria-controls="menu-panel" aria-expanded="false">'+
    photo(c.photo||c.id)+'<span>'+esc(c.name)+'</span>'+icon("chevron")+'</button>').join("")+
    '</div><div id="menu-panel"></div>';
}
const compactMenu = matchMedia("(max-width: 730px)");
function showGroup(id) {
  const category=catById.get(id);
  if(!category) return;
  for(const button of catalogMenu.querySelectorAll("[data-group]"))
    button.setAttribute("aria-expanded",String(button.dataset.group===id));
  const entries=products.filter(p=>p.category===id);
  const groups=new Map();
  for(const p of entries) {
    if(!groups.has(p.type)) groups.set(p.type,[]);
    groups.get(p.type).push(p);
  }
  $("#menu-panel").innerHTML='<button type="button" class="menu-back">'+icon("chevron")+'Категории</button>'+
    '<div class="menu-heading"><h2>'+link(categoryUrl(category),category.name)+'</h2>'+
    '<a href="'+categoryUrl(category)+'">Весь раздел '+icon("arrow")+'</a></div>'+
    '<div class="menu-groups">'+[...groups].map(([type,items])=>
      '<div><a class="menu-type" href="'+esc(categoryUrl(category,type))+'">'+esc(type)+' <span>('+items.length+')</span></a>'+
      items.slice(0,4).map(p=>link(productUrl(p),p.name)).join("")+
      (items.length>4?link(categoryUrl(category,type),"Все "+num(items.length)):"")+'</div>'
    ).join("")+'</div>'+(!entries.length?'<p>В этом разделе пока нет товаров.</p>':"");
}
function setMenu(open) {
  if(open===!catalogMenu.hidden) return;
  catalogMenu.hidden = !open;
  $("#catalog-toggle").setAttribute("aria-expanded",String(open));
  $("#catalog-toggle use").setAttribute("href",open?"#close":"#menu");
  if(!open) return;
  catalogMenu.classList.remove("in-group");
  const current=route();
  const initial=current.view==="product"?byId.get(current.id)?.category:current.id;
  if(!compactMenu.matches) showGroup(catById.has(initial)?initial:categories[0]?.id);
  else for(const button of catalogMenu.querySelectorAll("[data-group]")) button.setAttribute("aria-expanded","false");
}
compactMenu.addEventListener("change",()=>setMenu(false));
function previewGroup(event) {
  const button=event.target.closest("[data-group]");
  if(button && !compactMenu.matches && button.getAttribute("aria-expanded")!=="true")
    showGroup(button.dataset.group);
}
catalogMenu.addEventListener("focusin",previewGroup);
catalogMenu.addEventListener("pointerover",event=>{
  if(event.pointerType==="mouse") previewGroup(event);
});
catalogMenu.addEventListener("click",event=>{
  const button=event.target.closest("[data-group]");
  if(button) {
    showGroup(button.dataset.group);
    if(compactMenu.matches) {
      catalogMenu.classList.add("in-group");
      catalogMenu.scrollTop=0;
      $(".menu-back").focus();
    } else $("#menu-panel a").focus({preventScroll:true});
  } else if(event.target.closest(".menu-back")) {
    catalogMenu.classList.remove("in-group");
    const active=catalogMenu.querySelector('[aria-expanded="true"]');
    active?.setAttribute("aria-expanded","false");
    active?.focus();
  } else if(event.target.closest("a")) setMenu(false);
});
document.addEventListener("focusin",e=>{
  if(!catalogMenu.hidden && !catalogMenu.contains(e.target) && e.target!==$("#catalog-toggle")) setMenu(false);
});
document.addEventListener("keydown",e=>{
  if(e.target===$("#catalog-toggle") && (e.key==="ArrowDown" || (e.key==="Tab" && !e.shiftKey && !catalogMenu.hidden))) {
    e.preventDefault();setMenu(true);
    (catalogMenu.querySelector('[aria-expanded="true"]')||catalogMenu.querySelector("button"))?.focus();
  } else if(catalogMenu.contains(e.target)) {
    const buttons=[...catalogMenu.querySelectorAll("[data-group]")];
    const index=buttons.indexOf(e.target);
    if(index>=0 && ["ArrowUp","ArrowDown"].includes(e.key)) {
      e.preventDefault();
      const next=buttons[(index+(e.key==="ArrowUp"?-1:1)+buttons.length)%buttons.length];
      next.focus();
    } else if(index>=0 && e.key==="ArrowRight") {e.preventDefault();e.target.click();}
    else if(e.key==="ArrowLeft" && $("#menu-panel").contains(e.target)) {
      e.preventDefault();
      if(compactMenu.matches) $(".menu-back").click();
      else catalogMenu.querySelector('[aria-expanded="true"]')?.focus();
    }
  }
});
function chooseView(c, type, found) {
  const types = c ? [...new Set(products.filter(p=>p.category===c.id).map(p=>p.type))] : [];
  const tiles = types.length > 1 ? '<nav class="category-grid types" aria-label="Виды товаров">'+types.map(t => {
    const group = products.filter(p => p.category === c.id && p.type === t);
    const selected = t === type;
    return categoryCard(t, group.length, group[0].tilePhoto || group[0].photo, categoryUrl(c, selected ? "" : t), selected);
  }).join("")+'</nav>' : "";
  const sidebar = '<aside class="sidebar"><h2>Категории</h2><nav>'+categories.map(cat=>'<a '+(cat===c?'aria-current="page"':'')+' href="'+categoryUrl(cat)+'">'+esc(cat.name)+'</a>').join("")+'</nav></aside>';
  const list = found.slice();
  if(sort==="az") list.sort((a,b)=>a.name.localeCompare(b.name,"ru",{numeric:true}));
  if(sort==="za") list.sort((a,b)=>b.name.localeCompare(a.name,"ru",{numeric:true}));
  const toolbar = '<div class="toolbar">'+selectField('Сортировка','id="sort"',[['catalog','По каталогу'],['az','По названию А–Я'],['za','По названию Я–А']],sort)+'<div class="view-switch" role="group" aria-label="Вид каталога">'+["list","grid"].map(v=>'<button type="button" data-view="'+v+'" aria-pressed="'+(v===layout)+'" aria-label="'+(v==="list"?"Список":"Сетка")+'">'+icon(v==="list"?"rows":"grid")+'</button>').join("")+'</div></div>';
  const sectionTitle = type ? '<div class="selected-type">'+esc(type)+' '+link(categoryUrl(c),"Сбросить")+'</div>' : '';
  return tiles+'<div class="browse">'+sidebar+'<section class="listing" aria-label="Товары">'+toolbar+sectionTitle+(list.length?'<div class="items '+(layout==="grid"?"tiles":"")+'">'+list.map(itemCard).join("")+'</div>':'<div class="empty"><h2>Товары не найдены</h2><p>Попробуйте название изделия, ГОСТ или номер чертежа.</p>'+link(offline?"#catalog":"#catalog","Все категории")+'</div>')+'</section></div>';
}
function normalize(v) { return String(v).toLowerCase().replaceAll("ё","е").replace(/[^а-яa-z0-9]+/g," ").trim(); }
function matches(query) {
  const tokens=normalize(query).split(" ").filter(Boolean);
  if (!tokens.length) return [];
  return products.filter(p=>{
    const text=normalize([p.name,p.type,p.code||"",...p.spec.flat(),...(p.sizes||[]),catById.get(p.category).name].join(" "));
    return tokens.every(t=>text.includes(t));
  });
}
function catalogue(c, params) {
  let list=products.filter(p=>p.category===c.id);
  const requested=params.get("type")||"";
  const type=list.some(p=>p.type===requested)?requested:"";
  if(type) list=list.filter(p=>p.type===type);
  return crumb([["Каталог",offline?"#catalog":"#catalog"],[c.name]])+'<div class="page-title"><h1>'+esc(c.name)+'</h1><span>'+num(list.length)+'</span></div>'+chooseView(c,type,list);
}
function details(p) {
  const c=catById.get(p.category);
  return crumb([["Каталог",offline?"#catalog":"#catalog"],[c.name,categoryUrl(c)],[p.name]])+'<div class="detail"><div class="detail-photo">'+photo(p.photo)+(p.status==='demo'?'<small>Изображение для примера</small>':'')+'</div><section><a class="back-link" href="'+categoryUrl(c)+'">'+esc(c.name)+'</a><h1>'+esc(p.name)+'</h1>'+productArticle(p)+productTools(p)+(p.description?'<p>'+esc(p.description)+'</p>':'')+specs(p)+'<div class="detail-order"><strong>Цена по запросу</strong><p>Менеджер уточнит стоимость и срок доставки для выбранного количества.</p><div data-action="'+p.id+'">'+action(p)+'</div></div></section></div>';
}
function cartPage() {
  const entries=Object.entries(cart);
  const title=crumb([["Корзина"]])+'<div class="page-title"><h1>Корзина</h1>'+(entries.length?'<span>'+num(entries.length,["позиция","позиции","позиций"])+'</span>':'')+'</div>';
  if(!entries.length) return title+'<section class="empty cart-empty">'+icon("cart")+'<h2>Ваша корзина пуста</h2><p>Выберите товары, чтобы узнать стоимость и срок доставки.</p><a class="btn primary" href="#catalog">Перейти в каталог</a></section>';
  const lines=entries.map(([id])=>{
    const {p,size}=cartLine(id);
    return '<article class="cart-row"><a class="cart-photo" tabindex="-1" aria-hidden="true" href="'+productUrl(p)+'">'+photo(p.photo)+'</a><div class="cart-name">'+link(productUrl(p),p.name)+'<small>'+esc(catById.get(p.category).name)+(size?' · Размер: '+esc(size):"")+'</small></div><div class="cart-qty">'+stepper(p,id)+'<small>'+esc(p.unit)+'</small></div><button type="button" class="icon-btn remove" data-remove="'+esc(id)+'" aria-label="Удалить '+esc(p.name)+'">'+icon("trash")+'</button></article>';
  }).join("");
  if (offline) {
    const rows=entries.map(([key,quantity],index)=>{
      const {p,size}=cartLine(key);
      return (index+1)+". "+p.name+(size?" · "+size:"")+" — "+quantity+" "+p.unit;
    });
    const file="data:text/plain;charset=utf-8,"+encodeURIComponent("\uFEFFПарус · Список изделий\r\n\r\n"+rows.join("\r\n"));
    return title+'<div class="basket"><div><div class="cart-list">'+lines+'</div><a href="#catalog" class="continue">Продолжить выбор товаров</a></div><section class="checkout"><h2>Список для расчёта</h2><p>Скачайте список с размерами и количеством изделий. В демоверсии отправка заявок отключена.</p><a class="btn primary" download="parus-zayavka.txt" href="'+esc(file)+'">Скачать список</a></section></div>';
  }
}
function rememberDraft() {
  if(!$("#checkout")) return;
  draft={...draft,contact:$("#contact").value,city:$("#city").value,name:$("#rfq-name").value,company:$("#rfq-company").value,note:$("#rfq-note").value};
  save(draftKey,draft);
}
function render({scroll=false}={}) {
  const {view,id,params,anchor}=route();
  if(!offline && view==="cart" && params.has("selection")) {
    try {
      const entries=JSON.parse(params.get("selection"));
      if(Array.isArray(entries)) {
        for(const line of entries.slice(0,1000)) {
          if(Array.isArray(line) && typeof line[0]==="string" && cartLine(line[0]) && Number.isInteger(line[1]) && line[1]>0 && line[1]<=9999) cart[line[0]]=Math.max(cart[line[0]]||0,line[1]);
        }
        save(cartKey,cart);
      }
    } catch {}
    history.replaceState(null,"","#/cart");
  }
  const home=view==="home";
  if(home) page.hidden=true;
  else $("#home").hidden=true;
  setMenu(false);
  const activeCategory = view === "catalog" ? id : view === "product" ? byId.get(id)?.category : null;
  for (const a of $("#quick-links").children) {
    if (a.getAttribute("href") === (offline?"#":"")+"/catalog/"+activeCategory) a.setAttribute("aria-current", view === "catalog" ? "page" : "location");
    else a.removeAttribute("aria-current");
  }
  for (const a of document.querySelectorAll("[data-site-section]")) {
    if (a.dataset.siteSection === view) a.setAttribute("aria-current","page");
    else a.removeAttribute("aria-current");
  }
  const q=params.get("q")||"";
  if(document.activeElement!==search) search.value=view==="search"?q:"";
  $("#clear-search").hidden=!search.value;
  let title="Судовое снабжение";
  if(home) renderHome();
  else if(infoSections.has(view) && !id) {
    title=infoSections.get(view);
    const template=document.getElementById("section-"+view);
    page.innerHTML=crumb([[title]]);
    page.append(template.content.cloneNode(true));
  } else if(view==="catalog" && catById.has(id)) {
    title=catById.get(id).name;page.innerHTML=catalogue(catById.get(id),params);
  } else if(view==="product" && byId.has(id)) {
    title=byId.get(id).name;page.innerHTML=details(byId.get(id));

  } else if(view==="search") {
    title="Результаты поиска";const list=matches(q);
    page.innerHTML=crumb([[title]])+'<div class="page-title"><h1>Поиск'+(q?' «'+esc(q)+'»':'')+'</h1><span>'+num(list.length)+'</span></div>'+chooseView(null,"",list);
  } else if(view==="favorites" || view==="compare") {
    title=view==="favorites"?"Избранное":"Сравнение";
    page.innerHTML=selectionPage(view,title);
  } else if(view==="cart") {title="Корзина";page.innerHTML=cartPage();}
  else {title="Страница не найдена";page.innerHTML='<div class="empty"><h1>Страница не найдена</h1>'+link(offline?"#catalog":"#catalog","Перейти в каталог")+'</div>';}
  for (const name of ["photo","facts"]) {
    for (const slot of document.querySelectorAll("[data-company-"+name+"]:empty")) {
      slot.append($("#company-"+name).content.cloneNode(true));
    }
  }
  configureMaxLinks();
  if($("#sort")) $("#sort").value=sort;
  countBadge();
  selectionCounts(view);
  setSiteMeta(view,title+" — Парус");
  // Reveal only the requested view, after its content is ready.
  if(home) $("#home").hidden=false;
  else page.hidden=false;
  if(scroll) {
    const section=offline?"#"+params.get("section"):location.hash;
    const companyAnchor = view==="company" && ["#company-numbers","#company-production","#company-supply"].includes(section);
    const target=companyAnchor ? $(section) : home && ["catalog","delivery","about","contacts","main"].includes(anchor) ? document.getElementById(anchor) : null;
    if(target) { target.scrollIntoView({behavior:"instant"}); if(companyAnchor) target.focus({preventScroll:true}); }
    else window.scrollTo({top:0,behavior:"instant"});
    if(!target && document.activeElement!==search) $("#main").focus({preventScroll:true});
  }
}
function setQuantity(id,value) {
  const line=cartLine(id); if(busy || !line) return;
  const {p,size}=line;
  cart=readCart();
  const n=Math.min(9999,Math.max(0,Number.isFinite(value)?Math.floor(value):cart[id]||1));
  if(n) cart[id]=n; else delete cart[id];
  save(cartKey,cart);
  countBadge();
  if(route().view==="cart") {rememberDraft();page.innerHTML=cartPage();}
  else updatePurchase(p);
  $("#announce").textContent=p.name+(size?", размер "+size:"")+(n?" в корзине, "+n+" "+p.unit:" удалено из корзины");
}
function updatePurchase(p){
  document.querySelectorAll('[data-action="'+p.id+'"]').forEach(el=>{
    const picker=el.querySelector("[data-size-for]");
    if(picker) picker.value=pickedSize.get(p.id)||"";
    el.querySelector("[data-purchase]").innerHTML=purchaseButton(p);
  });
}
document.addEventListener("click",e=>{
  const b=e.target.closest("button");
  if(b?.id==="catalog-toggle") {setMenu(catalogMenu.hidden);return;}
  if(!catalogMenu.contains(e.target)) setMenu(false);
  if(!b || busy) return;
  const d=b.dataset;
  if(d.add) {
    const p=byId.get(d.add), select=b.closest("[data-action]")?.querySelector("[data-size-for]");
    if(select && !select.value) {select.focus();select.reportValidity();return;}
    if(p) setQuantity(lineKey(p.id,select?.value||""),1);
  }
  if(d.plus) setQuantity(d.plus,(readCart()[d.plus]||0)+1);
  if(d.minus) setQuantity(d.minus,(readCart()[d.minus]||0)-1);
  if(d.remove) setQuantity(d.remove,0);
  if(d.view) {layout=d.view;save("parus.layout",layout);render();$('[data-view="'+layout+'"]')?.focus();}
});
document.addEventListener("change",e=>{
  if(e.target.id==="sort") {sort=e.target.value;save("parus.sort",sort);render();$("#sort")?.focus();}

  if(e.target.dataset.sizeFor) {
    const p=byId.get(e.target.dataset.sizeFor);
    if(p){pickedSize.set(p.id,e.target.value);updatePurchase(p);}
  }
  if(e.target.dataset.qty) {
    const id=e.target.dataset.qty;
    if(/^\d{1,4}$/.test(e.target.value.trim()) && Number(e.target.value)>0) setQuantity(id,Number(e.target.value));
    else e.target.value=cart[id]||1;
  }
});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!catalogMenu.hidden){setMenu(false);$("#catalog-toggle").focus();}});
$("#search-form").addEventListener("submit",e=>{
  e.preventDefault();search.blur();
  const q=search.value.trim();
  location.hash=q?"/search?q="+encodeURIComponent(q):"catalog";
});
search.addEventListener("input",()=>$("#clear-search").hidden=!search.value);
$("#clear-search").addEventListener("click",()=>{search.value="";$("#clear-search").hidden=true;search.focus();});
window.addEventListener("hashchange",()=>render({scroll:true}));
window.addEventListener("storage",e=>{if(e.key===cartKey && !busy){cart=readCart();render();}});


// Supply the company's verified MAX profile URL here when it is received.
// An absent link is intentionally hidden rather than pointing to an unrelated profile.
const maxProfileUrl = "https://max.ru/u/f9LHodD0cOLtBitbfGsPuuwSS6BOLI8rC0Y43KDjb-tL1AIq7gkVL0KRwM4";
function configureMaxLinks() {
  if(!maxProfileUrl) return;
  for(const link of document.querySelectorAll("[data-max-link]")) {
    link.href=maxProfileUrl;link.hidden=false;link.closest("[data-max-container]")?.removeAttribute("hidden");
  }
}
const galleryDialog = document.querySelector(".gallery-dialog");
let galleryItems = [], galleryIndex = 0, galleryOpener = null;
function updateGalleryPhoto() {
  const item=galleryItems[galleryIndex], image=item.querySelector("img");
  const preview=galleryDialog.querySelector("[data-gallery-image]");
  preview.src=image.src;preview.alt=image.alt;
  galleryDialog.querySelector("[data-gallery-count]").textContent=(galleryIndex+1)+" / "+galleryItems.length;
  galleryDialog.querySelector("[data-gallery-description]").textContent=item.querySelector(".gallery-caption")?.textContent || image.alt;
  galleryDialog.querySelector("[data-gallery-prev]").hidden=galleryItems.length<2;
  galleryDialog.querySelector("[data-gallery-next]").hidden=galleryItems.length<2;
}
function moveGalleryPhoto(direction) {
  galleryIndex=(galleryIndex+direction+galleryItems.length)%galleryItems.length;
  updateGalleryPhoto();
}
document.addEventListener("click", event=>{
  const opener=event.target.closest("[data-gallery-photo]");
  if(!opener) return;
  galleryOpener=opener;
  galleryItems=[...opener.closest("[data-gallery]").querySelectorAll("[data-gallery-photo]")];
  galleryIndex=galleryItems.indexOf(opener);
  updateGalleryPhoto();
  galleryDialog.showModal();
  galleryDialog.querySelector("[data-gallery-close]").focus();
});
galleryDialog.querySelector("[data-gallery-close]").onclick=()=>galleryDialog.close();
galleryDialog.querySelector("[data-gallery-prev]").onclick=()=>moveGalleryPhoto(-1);
galleryDialog.querySelector("[data-gallery-next]").onclick=()=>moveGalleryPhoto(1);
galleryDialog.addEventListener("click",event=>{if(event.target===galleryDialog)galleryDialog.close();});
galleryDialog.addEventListener("keydown",event=>{
  if(event.key==="ArrowLeft"){event.preventDefault();moveGalleryPhoto(-1);}
  if(event.key==="ArrowRight"){event.preventDefault();moveGalleryPhoto(1);}
});
galleryDialog.addEventListener("close",()=>galleryOpener?.focus());
window.addEventListener("hashchange",()=>{if(galleryDialog.open)galleryDialog.close();});

navigation();
render({scroll:Boolean(location.hash)});
