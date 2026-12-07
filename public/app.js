let products=[],courses=[],cart=(()=>{try{const v=JSON.parse(localStorage.getItem("fzCart")||"[]");return Array.isArray(v)?v.filter(x=>Number.isInteger(Number(x.id))&&Number.isInteger(Number(x.quantity))&&Number(x.quantity)>0).map(x=>({id:Number(x.id),quantity:Number(x.quantity)})):[]}catch(e){return []}})(),filter="الكل",phone="0797992393",favorites=(()=>{try{return JSON.parse(localStorage.getItem("fzFavorites")||"[]").filter(Number.isFinite)}catch(e){return []}})(),coupon=(()=>{try{return JSON.parse(localStorage.getItem("fzCoupon")||"null")}catch(e){return null}})(),reviews={},couponValidationSeq=0;
const money=n=>Number(n).toLocaleString("fr-DZ")+" دج";
async function load(){try{const r=await fetch("/api/store");if(!r.ok)throw new Error("تعذر تحميل المتجر");const d=await r.json();products=d.products||[];courses=d.courses||[];phone=d.phone||phone;
 cart=cart.map(x=>{const p=products.find(y=>y.id===x.id);return p?{id:x.id,quantity:Math.min(x.quantity,Number(p.stock)||0)}:null}).filter(x=>x&&x.quantity>0);persistCart();updateCart();
 if(coupon&&coupon.code){const ok=await validateCouponCode(coupon.code,false);if(!ok)coupon=null;}try{const rr=await fetch("/api/reviews");reviews=await rr.json()}catch(e){}renderCategoryFilters();renderProducts();renderCourses();renderWishlist();document.getElementById("whatsapp").href="https://wa.me/213"+phone.replace(/^0/,"");}catch(err){toast("تعذر تحميل المنتجات. حدّثي الصفحة بعد قليل.");console.error(err)}}
function renderCategoryFilters(){const box=document.querySelector("#shop .filters");if(!box)return;const cats=[...new Set(products.map(p=>p.category).filter(Boolean))];box.innerHTML=["الكل",...cats].map(c=>`<button class="filter ${filter===c?"active":""}" onclick="setFilter(${JSON.stringify(c)},this)">${esc(c)}</button>`).join("")}
function setFilter(f,b){filter=f;document.querySelectorAll("#shop .filters .filter").forEach(x=>x.classList.remove("active"));b.classList.add("active");renderProducts()}
function renderProducts(){let q=(document.getElementById("search")?.value||"").toLowerCase();let list=products.filter(p=>(filter==="الكل"||p.category===filter)&&`${p.name} ${p.category||""} ${p.sku||""} ${p.barcode||""}`.toLowerCase().includes(q));const sort=document.getElementById("sortProducts")?.value||"default";if(sort==="priceAsc")list.sort((a,b)=>Number(a.price)-Number(b.price));if(sort==="priceDesc")list.sort((a,b)=>Number(b.price)-Number(a.price));if(sort==="name")list.sort((a,b)=>a.name.localeCompare(b.name,"ar"));document.getElementById("products").innerHTML=list.map(p=>{const rs=reviews[p.id]||[];const avg=rs.length?(rs.reduce((a,x)=>a+Number(x.rating),0)/rs.length).toFixed(1):"—";return `<article class="product"><img src="${esc(p.image||"https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=800&q=80")}" onerror="this.src='/images/makeup-brushes.png'"><div class="productInfo"><span class="eyebrow">${esc(p.category)}</span><h3>${esc(p.name)}</h3><p>${esc(p.description)}</p><div class="ratingLine">★ ${avg} · ${rs.length} تقييم</div><div class="stockNote ${Number(p.stock)<=0?'out':Number(p.stock)<=3?'low':''}">${Number(p.stock)<=0?'غير متوفر حالياً':Number(p.stock)<=3?`باقي ${Number(p.stock)} فقط`:'متوفر'}</div><div class="productBottom"><span class="price">${money(p.price)}</span><div class="productActions"><button class="favoriteBtn ${favorites.includes(p.id)?'active':''}" aria-label="إضافة للمفضلة" onclick="toggleFavorite(${p.id})">♡</button><button class="add" ${Number(p.stock)<=0?'disabled':''} onclick="addCart(${p.id})">أضيفي للسلة +</button></div></div><form class="reviewForm" onsubmit="submitReview(event,${p.id})"><select name="rating" required><option value="">قيّمي المنتج</option><option value="5">★★★★★ ممتاز</option><option value="4">★★★★ جيد جداً</option><option value="3">★★★ جيد</option><option value="2">★★ مقبول</option><option value="1">★ يحتاج تحسين</option></select><textarea name="comment" maxlength="300" placeholder="اكتبي رأيك (اختياري)"></textarea><button class="filter">إرسال التقييم</button></form></div></article>`}).join("")||"<p>لا توجد منتجات حالياً.</p>";}
function renderCourses(){document.getElementById("coursesList").innerHTML=courses.map(c=>`<article class="course"><span class="level">${esc(c.level)}</span><h3>${esc(c.title)}</h3><p>${esc(c.description)}</p><p>المدة: ${esc(c.duration)}</p><b class="price">${money(c.price)}</b><br><button class="goldBtn" onclick="registerCourse('${esc(c.title)}')">التسجيل في التكوين</button></article>`).join("")||"<p>سيتم الإعلان عن التكوينات قريباً.</p>";}
function addCart(id){const p=products.find(p=>p.id===id);if(!p||Number(p.stock)<=0)return toast("هذا المنتج غير متوفر حالياً");let x=cart.find(x=>x.id===id);if(x&&x.quantity>=Number(p.stock))return toast("وصلتِ للكمية المتوفرة في المخزون");x?x.quantity++:cart.push({id,quantity:1});updateCart();if(coupon)validateCouponCode(coupon.code,false);toast("تمت إضافة المنتج إلى السلة");if(document.getElementById("cartModal").classList.contains("show"))renderCart()}
function persistCart(){try{localStorage.setItem("fzCart",JSON.stringify(cart));}catch(e){console.warn("Cart storage unavailable",e)}}
function persistCoupon(){try{if(coupon)localStorage.setItem("fzCoupon",JSON.stringify({code:coupon.code}));else localStorage.removeItem("fzCoupon");}catch(e){}}
function updateCart(){persistCart();document.getElementById("cartCount").textContent=cart.reduce((s,x)=>s+x.quantity,0)}
function openCart(){document.getElementById("cartModal").classList.add("show");renderCart()}function closeCart(){document.getElementById("cartModal").classList.remove("show")}
function renderCart(){
 let el=document.getElementById("cartItems");
 el.innerHTML=cart.map(x=>{let p=products.find(p=>p.id===x.id);return p?`<div class="cartLine"><span>${esc(p.name)}<br><small>${money(p.price)} للوحدة</small></span><div class="qtyControls"><button type="button" onclick="changeQty(${x.id},-1)" aria-label="إنقاص">−</button><b>${x.quantity}</b><button type="button" onclick="changeQty(${x.id},1)" aria-label="زيادة" ${x.quantity>=Number(p.stock)?"disabled":""}>+</button></div><b>${money(p.price*x.quantity)}</b><button onclick="removeCart(${x.id})">حذف</button></div>`:""}).join("")||"<p>السلة فارغة حالياً.</p>";
 const subtotal=cart.reduce((s,x)=>s+(Number(products.find(p=>p.id===x.id)?.price)||0)*x.quantity,0);
 const discount=Math.min(subtotal,Math.max(0,Number(coupon?.discount)||0));
 const total=subtotal-discount;
 const totalEl=document.getElementById("cartTotal");
 totalEl.innerHTML=`<div class="totalLine"><span>المجموع قبل التخفيض</span><b>${money(subtotal)}</b></div>${discount?`<div class="totalLine discountLine"><span>التخفيض (${esc(coupon?.code||"")})</span><b>− ${money(discount)}</b></div>`:""}<div class="totalLine finalTotal"><span>المبلغ المطلوب دفعه</span><b>${money(total)}</b></div>`;
}
function changeQty(id,delta){const x=cart.find(x=>x.id===id),p=products.find(p=>p.id===id);if(!x||!p)return;x.quantity+=delta;if(x.quantity<1)cart=cart.filter(y=>y.id!==id);else if(x.quantity>Number(p.stock))x.quantity=Number(p.stock);updateCart();if(coupon)validateCouponCode(coupon.code,false);renderCart()}
function removeCart(id){cart=cart.filter(x=>x.id!==id);updateCart();if(coupon)validateCouponCode(coupon.code,false);renderCart()}
document.getElementById("orderForm").onsubmit=async e=>{e.preventDefault();if(!cart.length)return toast("السلة فارغة");let f=Object.fromEntries(new FormData(e.target));f.customerKey=getCustomerKey();f.items=cart;if(coupon)f.coupon=coupon.code;let r=await fetch("/api/orders",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(f)}),d=await r.json();if(!r.ok)return toast(d.error||"حدث خطأ");cart=[];coupon=null;persistCoupon();updateCart();e.target.reset();document.getElementById("couponMessage").textContent="";closeCart();toast("وصل طلبك بنجاح! تقدري تتابعيه في قسم تتبّع طلبك أسفل الصفحة.");loadMyOrders();};
function registerCourse(name){document.getElementById("courseName").value=name;document.getElementById("courseModal").classList.add("show")}function closeCourse(){document.getElementById("courseModal").classList.remove("show")}
document.getElementById("courseForm").onsubmit=async e=>{e.preventDefault();let r=await fetch("/api/registrations",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(Object.fromEntries(new FormData(e.target)))}),d=await r.json();if(!r.ok)return toast(d.error||"حدث خطأ");e.target.reset();closeCourse();toast("تم إرسال طلب التسجيل بنجاح");};
function toast(t){let x=document.getElementById("toast");x.textContent=t;x.classList.add("show");setTimeout(()=>x.classList.remove("show"),3500)}
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
load();
// V7: reveal content as it enters the viewport and show a back-to-top control.
(function(){
 const targets=()=>document.querySelectorAll('.section,.trust,.product,.course,.contact');
 const obs=('IntersectionObserver' in window)?new IntersectionObserver(entries=>{
  entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in-view');obs.unobserve(e.target);}});
 },{threshold:.08}):null;
 function reveal(){targets().forEach(el=>{if(!el.classList.contains('reveal')){el.classList.add('reveal');if(obs)obs.observe(el);else el.classList.add('in-view');}});}
 window.addEventListener('load',reveal);
 const topBtn=document.getElementById('backToTop');
 window.addEventListener('scroll',()=>{if(topBtn)topBtn.classList.toggle('visible',window.scrollY>420);},{passive:true});
 const grid=document.getElementById('products');
 if(grid&&'MutationObserver'in window)new MutationObserver(reveal).observe(grid,{childList:true});
 setTimeout(reveal,300);
})();

// V8: favorites, customer reviews, order lookup and multilingual storefront.
function toggleFavorite(id){favorites=favorites.includes(id)?favorites.filter(x=>x!==id):[...favorites,id];localStorage.setItem("fzFavorites",JSON.stringify(favorites));renderProducts();renderWishlist()}
function renderWishlist(){const el=document.getElementById("wishlistProducts");if(!el)return;const items=products.filter(p=>favorites.includes(p.id));el.innerHTML=items.map(p=>`<article class="product"><img src="${esc(p.image||'/images/makeup-brushes.png')}"><div class="productInfo"><h3>${esc(p.name)}</h3><b class="price">${money(p.price)}</b><div class="productBottom"><button class="add" onclick="addCart(${p.id})">أضيفي للسلة</button><button class="filter" onclick="toggleFavorite(${p.id})">إزالة</button></div></div></article>`).join("")||"<p>لم تضيفي منتجات للمفضلة بعد.</p>"}
async function submitReview(e,id){e.preventDefault();const f=Object.fromEntries(new FormData(e.target));const r=await fetch('/api/reviews/'+id,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(f)});const d=await r.json();if(!r.ok)return toast(d.error||'تعذر إرسال التقييم');reviews[id]=d.reviews;renderProducts();toast('شكراً على تقييمك!')}
async function validateCouponCode(code,showMessage=true){
 const seq=++couponValidationSeq;
 const msg=document.getElementById("couponMessage");
 const subtotal=cart.reduce((s,x)=>s+(Number(products.find(p=>p.id===x.id)?.price)||0)*x.quantity,0);
 if(subtotal<=0){coupon=null;persistCoupon();renderCart();if(showMessage&&msg)msg.textContent="أضيفي منتجاً إلى السلة أولاً.";return false;}
 try{
  const r=await fetch("/api/coupons/validate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code,subtotal})});
  const d=await r.json();
  if(seq!==couponValidationSeq)return false;
  if(!r.ok){coupon=null;persistCoupon();if(showMessage&&msg)msg.textContent=d.error||"الكوبون غير صالح";renderCart();return false;}
  coupon={code:d.code,discount:Number(d.discount)||0};persistCoupon();
  const couponInput=document.getElementById("couponCode");if(couponInput)couponInput.value=d.code;
  if(showMessage&&msg)msg.textContent=d.message+" — وفرتِ "+money(d.discount);
  renderCart();return true;
 }catch(e){if(seq===couponValidationSeq&&showMessage&&msg)msg.textContent="تعذر التحقق من الكوبون. حاولي مجدداً.";return false;}
}
function applyCoupon(){const code=document.getElementById("couponCode").value.trim().toUpperCase();if(!code){couponValidationSeq++;coupon=null;persistCoupon();document.getElementById("couponMessage").textContent="أدخلي كود التخفيض أولاً.";renderCart();return;}validateCouponCode(code,true)}
function getCustomerKey(){
 try{
  let key=localStorage.getItem("fzCustomerKey");
  if(!/^[a-f0-9-]{36}$/i.test(key||"")){
   key=(window.crypto&&crypto.randomUUID)?crypto.randomUUID():"xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==="x"?r:(r&3|8)).toString(16)});
   localStorage.setItem("fzCustomerKey",key);
  }
  return key;
 }catch(e){return ""}
}
async function loadMyOrders(){
 const box=document.getElementById("myOrdersList");if(!box)return;
 const key=getCustomerKey();
 if(!key){box.innerHTML='<p class="ordersEmpty">فعّلي التخزين المحلي في المتصفح حتى تتمكني من متابعة طلباتك على هذا الجهاز.</p>';return;}
 box.innerHTML='<p class="ordersLoading">جارٍ تحميل طلباتك...</p>';
 try{
  const r=await fetch("/api/orders/mine?key="+encodeURIComponent(key),{cache:"no-store"});
  const d=await r.json();if(!r.ok)throw new Error(d.error||"تعذر تحميل الطلبات");
  const orders=d.orders||[];
  box.innerHTML=orders.length?orders.map(o=>`<article class="myOrderCard">
   <div class="myOrderHead"><b>طلب رقم #${esc(o.id)}</b><span class="myOrderStatus">${esc(o.status)}</span></div>
   <div class="myOrderMeta">${new Date(o.createdAt).toLocaleString('ar-DZ')}</div>
   <div class="myOrderItems">${(o.items||[]).map(i=>`<span>${esc(i.name)} × ${Number(i.quantity)||0}</span>`).join("")}</div>
   ${Number(o.discount)>0?`<div class="myOrderDiscount">التخفيض: −${money(o.discount)}</div>`:""}
   <div class="myOrderTotal">المبلغ الإجمالي: <b>${money(o.total)}</b></div>
  </article>`).join(""):'<p class="ordersEmpty">ما عندك حتى طلبية بعد. كي تديري أول طلب، راح تظهر هنا تلقائياً وتقدري تتابعي حالتها.</p>';
 }catch(e){console.error("My orders error:",e);box.innerHTML='<p class="ordersEmpty">تعذر تحميل طلباتك. حاولي تحديث الصفحة.</p>';}
}
async function trackOrder(){
 const rawId=document.getElementById("trackOrderId").value.trim();
 const id=rawId.replace(/[^0-9]/g,"");
 const ph=document.getElementById("trackPhone").value.trim();
 const box=document.getElementById("trackingResult");
 const button=document.querySelector(".trackingForm .goldBtn");
 if(!id||!ph){box.textContent="أدخلي رقم الطلب ورقم الهاتف.";return}
 if(!id){box.textContent="أدخلي رقم الطلب الذي ظهر بعد تأكيد الطلب.";return}
 const originalText=button?.textContent;
 if(button){button.disabled=true;button.textContent="جارٍ البحث..."}
 box.textContent="";
 try{
  const params=new URLSearchParams({id,phone:ph});
  const response=await fetch("/api/orders/track?"+params.toString(),{headers:{"Accept":"application/json"}});
  let data={};
  try{data=await response.json()}catch(parseError){}
  if(!response.ok){box.textContent=data.error||"لم يتم العثور على طلب مطابق. تحققي من رقم الطلب والهاتف.";return}
  box.innerHTML=`<div class="trackCard"><b>الطلب #${esc(data.id)}</b><br>الحالة: <strong>${esc(data.status)}</strong><br>المجموع: ${money(data.total)}<br>تاريخ الطلب: ${new Date(data.createdAt).toLocaleString('ar-DZ')}</div>`;
 }catch(error){
  console.error("Order tracking failed:",error);
  box.textContent="تعذر الاتصال بالخادم. تحققي من الإنترنت وحاولي مرة أخرى.";
 }finally{
  if(button){button.disabled=false;button.textContent=originalText||"تتبّع الطلب"}
 }
}
const translations={fr:{'متجر الجمال':'Boutique beauté','التكوينات المتاحة':'Formations disponibles','تواصلي معنا':'Contactez-nous','قائمة المفضلة ♡':'Favoris ♡','تتبّع طلبك':'Suivre ma commande','أسئلة شائعة':'Questions fréquentes','اكتشفي المتجر':'Découvrir la boutique','السلة':'Panier'},en:{'متجر الجمال':'Beauty Store','التكوينات المتاحة':'Available Courses','تواصلي معنا':'Contact Us','قائمة المفضلة ♡':'Wishlist ♡','تتبّع طلبك':'Track Your Order','أسئلة شائعة':'FAQ','اكتشفي المتجر':'Explore Store','السلة':'Cart'}};
function setLanguage(lang){localStorage.setItem('fzLanguage',lang);document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';document.querySelectorAll('h2,nav a,.hero .goldBtn,.hero .outlineBtn,summary').forEach(el=>{if(!el.dataset.originalText)el.dataset.originalText=el.textContent.trim();const original=el.dataset.originalText;el.textContent=lang==='ar'?original:(translations[lang]?.[original]||original)});}

/* V8.9 — gentle reveal, floating hearts and click sparkles */
(function initCuteMotion(){
 const reduced=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 const observeTargets=()=>{
  if(reduced)return;
  const targets=document.querySelectorAll(".section,.trust,.courseBand,.about,.contact,.product,.course,.myOrderCard,.faqSection");
  if(!("IntersectionObserver"in window)){targets.forEach(x=>x.classList.add("is-visible"));return;}
  if(!window.__fzRevealObserver){
   window.__fzRevealObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{
    if(entry.isIntersecting){entry.target.classList.add("is-visible");window.__fzRevealObserver.unobserve(entry.target)}
   }),{threshold:.08,rootMargin:"0px 0px -35px 0px"});
  }
  targets.forEach((el,i)=>{
   if(!el.classList.contains("is-reveal")){el.classList.add("is-reveal");el.style.transitionDelay=(Math.min(i%5,4)*65)+"ms"}
   window.__fzRevealObserver.observe(el);
  });
 };
 const addFloaties=()=>{
  if(reduced||document.querySelector(".cute-floaties"))return;
  const layer=document.createElement("div");layer.className="cute-floaties";layer.setAttribute("aria-hidden","true");document.body.appendChild(layer);
  const symbols=["♡","✦","✧","♥"];
  const spawn=()=>{
   if(document.hidden)return;
   const el=document.createElement("span");el.className="cute-floaty";el.textContent=symbols[Math.floor(Math.random()*symbols.length)];
   el.style.setProperty("--left",Math.random()*100+"%");
   el.style.setProperty("--size",(11+Math.random()*13)+"px");
   el.style.setProperty("--duration",(9+Math.random()*7)+"s");
   el.style.setProperty("--drift",(-35+Math.random()*70)+"px");
   layer.appendChild(el);setTimeout(()=>el.remove(),17000);
  };
  for(let i=0;i<5;i++)setTimeout(spawn,i*850);
  setInterval(spawn,2600);
 };
 const sparkle=(x,y)=>{
  if(reduced)return;
  const s=document.createElement("span");s.className="cute-spark";s.textContent=["✦","♡","✧"][Math.floor(Math.random()*3)];
  s.style.left=x+"px";s.style.top=y+"px";document.body.appendChild(s);setTimeout(()=>s.remove(),750);
 };
 document.addEventListener("click",e=>{
  const target=e.target.closest("button,.goldBtn,.outlineBtn,.add,.cartBtn");
  if(!target||reduced)return;
  sparkle(e.clientX,e.clientY);
  const rect=target.getBoundingClientRect(),r=document.createElement("span");r.className="cute-ripple";
  const size=Math.max(rect.width,rect.height);r.style.width=r.style.height=size+"px";r.style.left=(e.clientX-rect.left-size/2)+"px";r.style.top=(e.clientY-rect.top-size/2)+"px";target.appendChild(r);setTimeout(()=>r.remove(),700);
 });
 const topbar=document.querySelector(".top");
 const onScroll=()=>{if(topbar)topbar.classList.toggle("is-scrolled",window.scrollY>18)};
 window.addEventListener("scroll",onScroll,{passive:true});onScroll();
 document.addEventListener("DOMContentLoaded",()=>{observeTargets();addFloaties()});
 const watchIds=["products","coursesList","wishlistProducts","myOrdersList"];
 if("MutationObserver"in window){
  const mo=new MutationObserver(()=>observeTargets());
  watchIds.forEach(id=>{const el=document.getElementById(id);if(el)mo.observe(el,{childList:true,subtree:true})});
 }
})();

document.addEventListener('DOMContentLoaded',()=>{loadMyOrders();const l=document.getElementById('languageSelect');if(l){l.value=localStorage.getItem('fzLanguage')||'ar';setLanguage(l.value)}});
