require("dotenv").config();
const express = require("express");
const session = require("express-session");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const app = express();
const normalizePhone = value => {
 let digits = String(value || "").replace(/\D/g, "");
 // Accept Algerian numbers entered as 07..., +2137..., or 002137...
 if (digits.startsWith("00213")) digits = "0" + digits.slice(5);
 else if (digits.startsWith("213")) digits = "0" + digits.slice(3);
 return digits;
};
const PORT = process.env.PORT || 3000;
if (process.env.NODE_ENV === "production" && (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32 || !process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD === "ChangeMe123!")) throw new Error("Production requires a SESSION_SECRET of at least 32 characters and unique ADMIN_USERNAME/ADMIN_PASSWORD values.");
const DB = path.join(__dirname, "data", "store.json");
const read = () => {
 const d = JSON.parse(fs.readFileSync(DB, "utf8"));
 for (const key of ["products","courses","orders","registrations","expenses"]) if (!Array.isArray(d[key])) d[key] = [];
 if (!Array.isArray(d.coupons)) d.coupons = [
  {id:1,code:"PINK10",type:"percent",value:10,minOrder:0,maxDiscount:0,usageLimit:0,usageCount:0,expiresAt:"",active:true},
  {id:2,code:"WELCOME5",type:"percent",value:5,minOrder:0,maxDiscount:0,usageLimit:0,usageCount:0,expiresAt:"",active:true}
 ];
 if (!d.reviews || typeof d.reviews !== "object") d.reviews = {};
 return d;
};
const write = d => {
 const temp = DB + ".tmp";
 fs.writeFileSync(temp, JSON.stringify(d, null, 2));
 fs.renameSync(temp, DB);
};
const normalizeCoupon = value => String(value || "").trim().toUpperCase().replace(/\s+/g, "");
const couponStatus = (coupon, subtotal) => {
 if (!coupon || !coupon.active) return "كود التخفيض غير صالح أو غير مفعل";
 if (coupon.expiresAt && new Date(coupon.expiresAt + "T23:59:59") < new Date()) return "انتهت صلاحية هذا الكوبون";
 if (Number(coupon.usageLimit) > 0 && Number(coupon.usageCount || 0) >= Number(coupon.usageLimit)) return "تم استعمال هذا الكوبون للحد الأقصى";
 if (subtotal < Number(coupon.minOrder || 0)) return `الحد الأدنى للطلب هو ${Number(coupon.minOrder).toLocaleString("fr-DZ")} دج`;
 return "";
};
const calculateDiscount = (coupon, subtotal) => {
 let discount = coupon.type === "fixed" ? Number(coupon.value) : Math.round(subtotal * Number(coupon.value) / 100);
 if (Number(coupon.maxDiscount) > 0) discount = Math.min(discount, Number(coupon.maxDiscount));
 return Math.max(0, Math.min(Math.round(discount), subtotal));
};
app.disable("x-powered-by");
app.use((req,res,next)=>{res.setHeader("X-Content-Type-Options","nosniff");res.setHeader("Referrer-Policy","strict-origin-when-cross-origin");res.setHeader("X-Frame-Options","SAMEORIGIN");next();});
app.use(express.json({limit:"1mb"}));
app.use(express.urlencoded({extended:true}));
app.use(session({secret:process.env.SESSION_SECRET || "dev-secret-change-me",resave:false,saveUninitialized:false,cookie:{httpOnly:true,sameSite:"lax",secure:process.env.NODE_ENV === "production",maxAge:8*60*60*1000}}));
app.use(express.static(path.join(__dirname,"public")));
const admin = (req,res,next) => req.session.admin ? next() : res.status(401).json({error:"Connexion administrateur requise"});
app.get("/api/store",(req,res)=>{const d=read();res.json({products:d.products.filter(x=>x.active),courses:d.courses.filter(x=>x.active),phone:process.env.STORE_PHONE||"0797992393"});});
app.post("/api/orders",(req,res)=>{
 const {customer,phone,address,items,note}=req.body;
 const customerKey=String(req.body.customerKey||"");
 if(!/^[a-f0-9-]{36}$/i.test(customerKey)) return res.status(400).json({error:"تعذر ربط الطلب بهذا الجهاز. حدّثي الصفحة وحاولي مجدداً."});
 if(!customer||!phone||!address||!Array.isArray(items)||!items.length) return res.status(400).json({error:"يرجى إكمال معلومات الطلب"});
 const d=read();
 const quantities=new Map();
 for(const item of items){const id=Number(item.id),qty=Number(item.quantity);if(!Number.isInteger(id)||!Number.isInteger(qty)||qty<1||qty>99)return res.status(400).json({error:"بيانات كمية المنتجات غير صحيحة"});quantities.set(id,(quantities.get(id)||0)+qty);}
 const lines=[];
 for(const [id,quantity] of quantities){const product=d.products.find(x=>x.id===id&&x.active);if(!product)return res.status(400).json({error:"أحد المنتجات لم يعد متوفراً"});if(!Number.isFinite(Number(product.stock))||Number(product.stock)<quantity)return res.status(400).json({error:`الكمية غير متوفرة للمنتج: ${product.name}`});lines.push({id:product.id,name:product.name,price:Number(product.price),costPrice:Number(product.costPrice)||0,quantity});}
 if(!lines.length)return res.status(400).json({error:"المنتجات المختارة غير متوفرة"});
 const subtotal=lines.reduce((s,x)=>s+x.price*x.quantity,0);
 const couponCode=normalizeCoupon(req.body.coupon);
 const selectedCoupon=couponCode ? d.coupons.find(x=>normalizeCoupon(x.code)===couponCode) : null;
 if (couponCode) { const problem=couponStatus(selectedCoupon,subtotal); if(problem) return res.status(400).json({error:problem}); }
 const discount=selectedCoupon ? calculateDiscount(selectedCoupon,subtotal) : 0;
 const total=subtotal-discount;
 let orderId=Date.now();while(d.orders.some(o=>o.id===orderId))orderId++;const order={id:orderId,customerKeyHash:crypto.createHash("sha256").update(customerKey).digest("hex"),customer:String(customer).trim().slice(0,120),phone:String(phone).trim().slice(0,40),address:String(address).trim().slice(0,300),note:String(note||"").slice(0,500),items:lines,subtotal,discount,coupon:selectedCoupon?selectedCoupon.code:"",total,status:"جديد",stockRestored:false,createdAt:new Date().toISOString()};
 for(const line of lines){const product=d.products.find(p=>p.id===line.id);product.stock=Number(product.stock)-line.quantity;}
 if(selectedCoupon) selectedCoupon.usageCount=Number(selectedCoupon.usageCount||0)+1;
 d.orders.unshift(order);write(d);res.json({ok:true,orderId:order.id,total,subtotal,discount});
});
app.post("/api/coupons/validate",(req,res)=>{
 const d=read(),code=normalizeCoupon(req.body.code),subtotal=Number(req.body.subtotal);
 if(!code || !Number.isFinite(subtotal) || subtotal<0) return res.status(400).json({error:"أدخلي كوداً صحيحاً"});
 const coupon=d.coupons.find(x=>normalizeCoupon(x.code)===code),problem=couponStatus(coupon,subtotal);
 if(problem) return res.status(400).json({error:problem});
 const discount=calculateDiscount(coupon,subtotal);
 res.json({ok:true,code:coupon.code,discount,total:subtotal-discount,message:coupon.type==="percent"?`تم تفعيل خصم ${coupon.value}%`:`تم تفعيل تخفيض بقيمة ${Number(coupon.value).toLocaleString("fr-DZ")} دج`});
});
app.get("/api/reviews",(req,res)=>{const d=read();res.json(d.reviews||{});});
app.post("/api/reviews/:id",(req,res)=>{const d=read(),id=Number(req.params.id),rating=Number(req.body.rating);if(!d.products.some(p=>p.id===id))return res.status(404).json({error:"المنتج غير موجود"});if(!Number.isInteger(rating)||rating<1||rating>5)return res.status(400).json({error:"اختاري تقييماً من 1 إلى 5"});d.reviews=d.reviews||{};d.reviews[id]=d.reviews[id]||[];if(d.reviews[id].length>=100)return res.status(429).json({error:"وصل المنتج للحد الأقصى من التقييمات"});d.reviews[id].push({rating,comment:String(req.body.comment||"").slice(0,300),createdAt:new Date().toISOString()});write(d);res.json({ok:true,reviews:d.reviews[id]});});
app.delete("/api/admin/reviews/:productId/:index",admin,(req,res)=>{const d=read(),id=Number(req.params.productId),index=Number(req.params.index),list=(d.reviews||{})[id]||[];if(!Number.isInteger(index)||index<0||index>=list.length)return res.status(404).json({error:"التقييم غير موجود"});list.splice(index,1);d.reviews[id]=list;write(d);res.json({ok:true});});
app.patch("/api/admin/registrations/:id",admin,(req,res)=>{const d=read(),item=(d.registrations||[]).find(x=>x.id===Number(req.params.id));if(!item)return res.status(404).json({error:"طلب التسجيل غير موجود"});const allowed=["جديد","تم التواصل","مؤكد","ملغي"];if(!allowed.includes(req.body.status))return res.status(400).json({error:"حالة التسجيل غير صالحة"});item.status=req.body.status;write(d);res.json(item);});
app.get("/api/orders/mine",(req,res)=>{
 const customerKey=String(req.query.key||"");
 if(!/^[a-f0-9-]{36}$/i.test(customerKey)) return res.status(400).json({error:"تعذر التحقق من الجهاز"});
 const keyHash=crypto.createHash("sha256").update(customerKey).digest("hex");
 const d=read();
 const orders=(d.orders||[]).filter(o=>o.customerKeyHash===keyHash).map(o=>({
  id:o.id,status:o.status,total:o.total,subtotal:o.subtotal,discount:o.discount||0,
  coupon:o.coupon||"",createdAt:o.createdAt,
  items:(o.items||[]).map(i=>({name:i.name,quantity:i.quantity,price:i.price}))
 }));
 res.setHeader("Cache-Control","no-store");
 res.json({orders});
});
app.get("/api/orders/track",(req,res)=>{const d=read(),id=Number(req.query.id),phone=normalizePhone(req.query.phone);const o=d.orders.find(x=>x.id===id&&normalizePhone(x.phone)===phone);if(!o)return res.status(404).json({error:"لم يتم العثور على طلب مطابق"});res.json({id:o.id,status:o.status,total:o.total,createdAt:o.createdAt});});
app.post("/api/registrations",(req,res)=>{
 const {name,phone,course}=req.body;if(!name||!phone||!course)return res.status(400).json({error:"أكملي المعلومات من فضلك"});
 const d=read();if(!d.courses.some(c=>c.active&&c.title===course))return res.status(400).json({error:"التكوين المختار غير متاح حالياً"});d.registrations.unshift({id:Date.now(),name,phone,course,createdAt:new Date().toISOString(),status:"جديد"});write(d);res.json({ok:true});
});
app.post("/api/admin/login",(req,res)=>{
 const u=process.env.ADMIN_USERNAME||"admin",p=process.env.ADMIN_PASSWORD||"ChangeMe123!";
 if(req.body.username===u&&req.body.password===p){req.session.admin=true;return res.json({ok:true});}
 res.status(401).json({error:"اسم المستخدم أو كلمة المرور غير صحيحة"});
});
app.post("/api/admin/logout",(req,res)=>req.session.destroy(()=>res.json({ok:true})));
app.get("/api/admin/me",(req,res)=>res.json({loggedIn:!!req.session.admin}));
app.get("/api/admin/data",admin,(req,res)=>{const d=read();d.expenses=d.expenses||[];res.json(d)});
app.post("/api/admin/expenses",admin,(req,res)=>{const d=read(),x=req.body;if(!x.title||!Number.isFinite(Number(x.amount))||Number(x.amount)<=0)return res.status(400).json({error:"عنوان المصروف والمبلغ مطلوبان"});const item={id:Date.now(),title:String(x.title),category:x.category||"عام",amount:Number(x.amount),note:x.note||"",createdAt:new Date().toISOString()};d.expenses=d.expenses||[];d.expenses.unshift(item);write(d);res.json(item)});
app.delete("/api/admin/expenses/:id",admin,(req,res)=>{const d=read();d.expenses=(d.expenses||[]).filter(x=>x.id!==Number(req.params.id));write(d);res.json({ok:true})});
app.post("/api/admin/products",admin,(req,res)=>{
 const d=read(),p=req.body;
 if(!p.name||!Number.isFinite(Number(p.price)))return res.status(400).json({error:"اسم المنتج وسعر البيع اليدوي مطلوبان"});
 const barcode=String(p.barcode||"").trim();
 if(barcode&&d.products.some(x=>String(x.barcode||"").toLowerCase()===barcode.toLowerCase()))return res.status(409).json({error:"هذا الـ Barcode مسجل من قبل لمنتج آخر"});
 const item={id:Date.now(),name:p.name,barcode,category:p.category||"عام",price:Number(p.price),costPrice:Number(p.costPrice)||0,description:p.description||"",image:p.image||"",stock:Number(p.stock)||0,sku:p.sku||"",supplier:p.supplier||"",active:true};
 d.products.unshift(item);write(d);res.json(item);
});
app.patch("/api/admin/products/:id",admin,(req,res)=>{
 const d=read(),p=d.products.find(x=>x.id===Number(req.params.id));if(!p)return res.status(404).json({error:"غير موجود"});
 if(req.body.barcode!==undefined){const code=String(req.body.barcode||"").trim();if(code&&d.products.some(x=>x.id!==p.id&&String(x.barcode||"").toLowerCase()===code.toLowerCase()))return res.status(409).json({error:"هذا الـ Barcode مسجل لمنتج آخر"});req.body.barcode=code;}
 Object.assign(p,req.body);if(req.body.price!==undefined)p.price=Number(req.body.price);if(req.body.costPrice!==undefined)p.costPrice=Number(req.body.costPrice)||0;if(req.body.stock!==undefined)p.stock=Number(req.body.stock)||0;write(d);res.json(p);
});
app.delete("/api/admin/products/:id",admin,(req,res)=>{const d=read();d.products=d.products.filter(x=>x.id!==Number(req.params.id));write(d);res.json({ok:true});});
app.patch("/api/admin/orders/:id",admin,(req,res)=>{const d=read(),o=d.orders.find(x=>x.id===Number(req.params.id));if(!o)return res.status(404).json({error:"غير موجود"});const next=req.body.status||o.status;if(!["جديد","تم التأكيد","قيد التحضير","تم الإرسال","مكتمل","ملغي"].includes(next))return res.status(400).json({error:"حالة الطلب غير صالحة"});if(next==="ملغي"&&!o.stockRestored){for(const line of o.items){const p=d.products.find(x=>x.id===line.id);if(p)p.stock=Number(p.stock||0)+Number(line.quantity||0);}o.stockRestored=true;}else if(o.status==="ملغي"&&next!=="ملغي"&&o.stockRestored){for(const line of o.items){const p=d.products.find(x=>x.id===line.id);if(p){if(Number(p.stock)<Number(line.quantity||0))return res.status(400).json({error:"المخزون الحالي لا يكفي لإعادة تفعيل الطلب"});p.stock=Number(p.stock)-Number(line.quantity||0);}}o.stockRestored=false;}o.status=next;write(d);res.json(o);});
app.post("/api/admin/coupons",admin,(req,res)=>{
 const d=read(),x=req.body,code=normalizeCoupon(x.code),type=x.type==="fixed"?"fixed":"percent",value=Number(x.value),minOrder=Number(x.minOrder||0),maxDiscount=Number(x.maxDiscount||0),usageLimit=Number(x.usageLimit||0);
 if(!/^[A-Z0-9_-]{3,24}$/.test(code))return res.status(400).json({error:"الكود يجب أن يحتوي 3 إلى 24 حرفاً أو رقماً"});
 if(x.expiresAt && !/^\d{4}-\d{2}-\d{2}$/.test(String(x.expiresAt)))return res.status(400).json({error:"تاريخ انتهاء الكوبون غير صالح"});
 if(d.coupons.some(c=>normalizeCoupon(c.code)===code))return res.status(409).json({error:"هذا الكود موجود من قبل"});
 if(!Number.isFinite(value)||value<=0||(type==="percent"&&value>100)||!Number.isFinite(minOrder)||minOrder<0||!Number.isFinite(maxDiscount)||maxDiscount<0||!Number.isInteger(usageLimit)||usageLimit<0)return res.status(400).json({error:"تحققي من قيمة التخفيض والحدود"});
 const item={id:Date.now(),code,type,value,minOrder,maxDiscount,usageLimit,usageCount:0,expiresAt:String(x.expiresAt||""),active:x.active!==false};d.coupons.unshift(item);write(d);res.json(item);
});
app.patch("/api/admin/coupons/:id",admin,(req,res)=>{
 const d=read(),c=d.coupons.find(x=>x.id===Number(req.params.id));if(!c)return res.status(404).json({error:"الكوبون غير موجود"});
 const x=req.body,code=x.code!==undefined?normalizeCoupon(x.code):c.code;
 if(!/^[A-Z0-9_-]{3,24}$/.test(code))return res.status(400).json({error:"صيغة الكود غير صالحة"});
 if(x.expiresAt && !/^\d{4}-\d{2}-\d{2}$/.test(String(x.expiresAt)))return res.status(400).json({error:"تاريخ انتهاء الكوبون غير صالح"});
 if(d.coupons.some(y=>y.id!==c.id&&normalizeCoupon(y.code)===code))return res.status(409).json({error:"هذا الكود موجود من قبل"});
 const type=x.type!==undefined?(x.type==="fixed"?"fixed":"percent"):c.type,value=x.value!==undefined?Number(x.value):c.value;
 if(!Number.isFinite(value)||value<=0||(type==="percent"&&value>100))return res.status(400).json({error:"قيمة التخفيض غير صالحة"});
 Object.assign(c,{code,type,value});for(const k of ["minOrder","maxDiscount","usageLimit"])if(x[k]!==undefined){const n=Number(x[k]);if(!Number.isFinite(n)||n<0||(k==="usageLimit"&&!Number.isInteger(n)))return res.status(400).json({error:"إحدى الحدود غير صالحة"});c[k]=n;}if(x.expiresAt!==undefined)c.expiresAt=String(x.expiresAt||"");if(x.active!==undefined)c.active=!!x.active;write(d);res.json(c);
});
app.delete("/api/admin/coupons/:id",admin,(req,res)=>{const d=read();d.coupons=d.coupons.filter(x=>x.id!==Number(req.params.id));write(d);res.json({ok:true});});
app.post("/api/admin/courses",admin,(req,res)=>{const d=read(),c=req.body;if(!c.title)return res.status(400).json({error:"عنوان التكوين مطلوب"});const item={id:Date.now(),title:c.title,level:c.level||"مبتدئات",price:Number(c.price)||0,duration:c.duration||"يحدد لاحقاً",description:c.description||"",active:true};d.courses.unshift(item);write(d);res.json(item);});
app.delete("/api/admin/courses/:id",admin,(req,res)=>{const d=read();d.courses=d.courses.filter(x=>x.id!==Number(req.params.id));write(d);res.json({ok:true});});
app.get("*",(req,res)=>res.sendFile(path.join(__dirname,"public","index.html")));
app.listen(PORT,()=>console.log(`FATIMA ZOHRA BEAUTY STORE running at http://localhost:${PORT}`));