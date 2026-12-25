import {
  db, auth, storage, ref, uploadBytes, getDownloadURL, collection, addDoc, getDocs, doc, updateDoc, deleteDoc,
  query, orderBy, onSnapshot, signInWithEmailAndPassword, signOut, onAuthStateChanged
} from './firebase-config.js';

const WHATSAPP_NUMBER = '213550000000'; // غيّره إلى رقم المتجر بصيغة دولية دون +
const $ = (id) => document.getElementById(id);
const money = (value) => `${Number(value || 0).toLocaleString('fr-FR')} دج`;
const escapeHTML = (value = '') => String(value).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const showLoader = (show) => { if ($('loader')) $('loader').style.display = show ? 'flex' : 'none'; };
const showToast = (message, type = 'success') => {
  let host = $('toast-container');
  if (!host) { host = document.createElement('div'); host.id = 'toast-container'; document.body.appendChild(host); }
  const toast = document.createElement('div'); toast.className = `toast ${type}`; toast.textContent = message; host.appendChild(toast);
  setTimeout(() => toast.remove(), 3500);
};
const safeImage = (url) => {
  try { const u = new URL(url, location.href); return ['https:', 'http:'].includes(u.protocol) ? u.href : ''; }
  catch { return ''; }
};
const wilayas = [
  {id:1,name:'أدرار',price:900},{id:2,name:'الشلف',price:550},{id:3,name:'الأغواط',price:750},{id:4,name:'أم البواقي',price:500},
  {id:5,name:'باتنة',price:550},{id:6,name:'بجاية',price:550},{id:7,name:'بسكرة',price:650},{id:8,name:'بشار',price:900},
  {id:9,name:'البليدة',price:400},{id:10,name:'البويرة',price:450},{id:11,name:'تمنراست',price:1200},{id:12,name:'تبسة',price:650},
  {id:13,name:'تلمسان',price:650},{id:14,name:'تيارت',price:600},{id:15,name:'تيزي وزو',price:500},{id:16,name:'الجزائر',price:400},
  {id:17,name:'الجلفة',price:650},{id:18,name:'جيجل',price:550},{id:19,name:'سطيف',price:500},{id:20,name:'سعيدة',price:650},
  {id:21,name:'سكيكدة',price:450},{id:22,name:'سيدي بلعباس',price:650},{id:23,name:'عنابة',price:450},{id:24,name:'قالمة',price:500},
  {id:25,name:'قسنطينة',price:450},{id:26,name:'المدية',price:500},{id:27,name:'مستغانم',price:600},{id:28,name:'المسيلة',price:550},
  {id:29,name:'معسكر',price:600},{id:30,name:'ورقلة',price:800},{id:31,name:'وهران',price:550},{id:32,name:'البيض',price:850},
  {id:33,name:'إليزي',price:1200},{id:34,name:'برج بوعريريج',price:500},{id:35,name:'بومرداس',price:450},{id:36,name:'الطارف',price:500},
  {id:37,name:'تندوف',price:1200},{id:38,name:'تيسمسيلت',price:600},{id:39,name:'الوادي',price:750},{id:40,name:'خنشلة',price:550},
  {id:41,name:'سوق أهراس',price:550},{id:42,name:'تيبازة',price:450},{id:43,name:'ميلة',price:500},{id:44,name:'عين الدفلى',price:500},
  {id:45,name:'النعامة',price:850},{id:46,name:'عين تموشنت',price:650},{id:47,name:'غرداية',price:750},{id:48,name:'غليزان',price:600},
  {id:49,name:'تيميمون',price:1000},{id:50,name:'برج باجي مختار',price:1300},{id:51,name:'أولاد جلال',price:700},{id:52,name:'بني عباس',price:1000},
  {id:53,name:'عين صالح',price:1100},{id:54,name:'عين قزام',price:1300},{id:55,name:'تقرت',price:800},{id:56,name:'جانت',price:1300},
  {id:57,name:'المغير',price:800},{id:58,name:'المنيعة',price:850}
];

async function getProducts() {
  try { const snap = await getDocs(query(collection(db,'products'), orderBy('createdAt','desc'))); return snap.docs.map(d => ({id:d.id,...d.data()})); }
  catch (e) { console.error('Products read failed:', e); showToast('تعذر تحميل المنتجات. تحقق من اتصال Firebase.', 'error'); return []; }
}
async function getOrders() {
  try { const snap = await getDocs(query(collection(db,'orders'), orderBy('createdAt','desc'))); return snap.docs.map(d => ({id:d.id,...d.data()})); }
  catch (e) { console.error('Orders read failed:', e); showToast('تعذر تحميل الطلبات. تحقق من صلاحيات قاعدة البيانات.', 'error'); return []; }
}
async function uploadProductImages(files) {
  const selected = [...(files || [])];
  if (selected.some(file => !file.type.startsWith('image/'))) throw new Error('يسمح برفع ملفات الصور فقط');
  if (selected.some(file => file.size > 5 * 1024 * 1024)) throw new Error('حجم كل صورة يجب ألا يتجاوز 5MB');
  const urls = [];
  for (const file of selected) {
    const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80);
    const path = `products/${Date.now()}-${crypto.randomUUID()}-${cleanName}`;
    const imageRef = ref(storage, path);
    await uploadBytes(imageRef, file, { contentType: file.type });
    urls.push(await getDownloadURL(imageRef));
  }
  return urls;
}

async function saveProduct(data) {
  showLoader(true);
  try {
    const payload = {...data, updatedAt:new Date().toISOString()};
    if (payload.id) { const id = payload.id; delete payload.id; await updateDoc(doc(db,'products',id),payload); }
    else { payload.createdAt = new Date().toISOString(); await addDoc(collection(db,'products'),payload); }
    showToast('تم حفظ المنتج بنجاح'); return true;
  } catch(e) { console.error(e); showToast('فشل حفظ المنتج. راجع صلاحيات Firebase.', 'error'); return false; }
  finally { showLoader(false); }
}
async function saveOrder(order) { order.createdAt = new Date().toISOString(); await addDoc(collection(db,'orders'),order); }
async function login(email,password) {
  try { await signInWithEmailAndPassword(auth,email,password); return true; }
  catch(e) { console.error(e); showToast('تعذر تسجيل الدخول. تحقق من البيانات أو إعدادات Firebase Authentication.', 'error'); return false; }
}
async function logout() { try { await signOut(auth); location.reload(); } catch(e) { showToast('تعذر تسجيل الخروج','error'); } }
window.toggleMobileMenu = () => $('mobile-menu')?.classList.toggle('active');
window.closeSuccessModal = () => { if ($('success-modal')) $('success-modal').style.display='none'; };

// الصفحة الرئيسية: البحث، التصنيف، الفرز والبطاقات
if ($('products-grid')) {
  const grid = $('products-grid'); let products = [];
  const render = (items) => {
    grid.innerHTML = '';
    if (!items.length) { grid.innerHTML = '<p class="empty-state">لا توجد منتجات مطابقة لبحثك.</p>'; return; }
    items.forEach((p) => {
      const card = document.createElement('article'); card.className='card fade-in';
      const img = safeImage(p.image);
      card.innerHTML = `<div class="card-image"><img src="${escapeHTML(img)}" alt="${escapeHTML(p.name)}" loading="lazy"><span class="card-badge">${p.featured ? 'مميز' : 'متوفر'}</span></div><div class="card-body"><h3 class="card-title">${escapeHTML(p.name)}</h3><p class="card-description">${escapeHTML(p.desc || '')}</p><div class="card-price">${money(p.price)}</div><a class="btn-view" href="product.html?id=${encodeURIComponent(p.id)}">عرض التفاصيل <i class="fas fa-arrow-left"></i></a></div>`;
      grid.appendChild(card);
    });
  };
  const filter = () => {
    const term = ($('product-search')?.value || '').trim().toLocaleLowerCase();
    const cat = $('category-filter')?.value || 'all'; const sort = $('sort-select')?.value || 'newest';
    let result = products.filter(p => (!term || `${p.name||''} ${p.desc||''}`.toLocaleLowerCase().includes(term)) && (cat==='all' || p.category===cat));
    if (sort==='price-low') result.sort((a,b)=>(+a.price||0)-(+b.price||0));
    if (sort==='price-high') result.sort((a,b)=>(+b.price||0)-(+a.price||0));
    if (sort==='newest') result.sort((a,b)=>new Date(b.createdAt||0)-new Date(a.createdAt||0));
    render(result);
  };
  getProducts().then(data => { products=data; filter(); });
  ['product-search','category-filter','sort-select'].forEach(id => $(id)?.addEventListener(id==='product-search'?'input':'change',filter));
  document.querySelectorAll('.category-card').forEach(card => card.addEventListener('click',()=>{
    document.querySelectorAll('.category-card').forEach(c=>c.classList.remove('active')); card.classList.add('active');
    if ($('category-filter')) $('category-filter').value=card.dataset.category||'all'; filter();
  }));
}

// صفحة تفاصيل المنتج وإرسال الطلب
if ($('product-detail-container')) {
  const productId = new URLSearchParams(location.search).get('id');
  getProducts().then(products => {
    const p = products.find(x=>x.id===productId);
    if (!p) { $('product-detail-container').innerHTML='<div class="empty-state"><h2>المنتج غير موجود</h2><a href="index.html">العودة إلى المتجر</a></div>'; $('order-section')?.remove(); return; }
    const images = [...new Set([p.image,...(Array.isArray(p.images)?p.images:[])].filter(Boolean).map(safeImage).filter(Boolean))];
    const main = $('p-img'); if (main) { main.src=images[0]||''; main.alt=p.name||'صورة المنتج'; }
    const gallery=$('thumbnail-gallery');
    images.forEach((src,i)=>{ const im=document.createElement('img'); im.src=src; im.alt=`${p.name} ${i+1}`; im.className=`thumbnail ${i===0?'active':''}`; im.loading='lazy'; im.addEventListener('click',()=>{main.src=src; gallery.querySelectorAll('.thumbnail').forEach(t=>t.classList.remove('active')); im.classList.add('active');}); gallery?.appendChild(im); });
    if ($('p-title')) $('p-title').textContent=p.name||'';
    if ($('p-desc')) $('p-desc').textContent=p.desc||'لا يوجد وصف متاح.';
    if ($('p-price')) $('p-price').textContent=money(p.price);
    if ($('base-price')) $('base-price').value=Number(p.price)||0;
    if ($('summary-product-price')) $('summary-product-price').textContent=money(p.price);
    const select=$('wilaya');
    wilayas.forEach(w=>{ const o=document.createElement('option'); o.value=w.price; o.dataset.name=w.name; o.textContent=`${w.name} — ${money(w.price)}`; select?.appendChild(o); });
    const calc=()=>{ const delivery=Number(select?.value)||0; const total=(Number(p.price)||0)+delivery; if($('summary-delivery-price')) $('summary-delivery-price').textContent=money(delivery); if($('total-price')) $('total-price').textContent=money(total); return {delivery,total}; };
    select?.addEventListener('change',calc); calc();
    $('order-form')?.addEventListener('submit',async e=>{
      e.preventDefault();
      if (!select?.value) { showToast('يرجى اختيار ولاية التوصيل','error'); select?.focus(); return; }
      const phone=$('phone').value.replace(/\s+/g,'');
      if (!/^(0)(5|6|7)[0-9]{8}$/.test(phone)) { showToast('أدخل رقم هاتف جزائري صحيح من 10 أرقام','error'); $('phone').focus(); return; }
      const {delivery,total}=calc();
      const customer={fname:$('fname').value.trim(),lname:$('lname').value.trim(),phone,wilaya:select.options[select.selectedIndex].dataset.name,address:$('address').value.trim()};
      if (!customer.fname||!customer.lname||!customer.address) { showToast('يرجى إكمال جميع المعلومات','error'); return; }
      // فتح نافذة واتساب قبل await لتجنب حظر النوافذ المنبثقة من المتصفح
      const waWindow=window.open('about:blank','_blank');
      showLoader(true);
      try {
        await saveOrder({status:'جديد',product:{id:p.id,name:p.name,price:Number(p.price)||0,image:p.image||''},customer,deliveryPrice:delivery,total,date:new Date().toLocaleString('ar-DZ'),source:'website'});
        const msg=[ 'طلب جديد من المتجر',`المنتج: ${p.name}`,`سعر المنتج: ${money(p.price)}`,`التوصيل: ${money(delivery)}`,`الإجمالي: ${money(total)}`,`الزبون: ${customer.fname} ${customer.lname}`,`الهاتف: ${phone}`,`الولاية: ${customer.wilaya}`,`العنوان: ${customer.address}` ].join('\n');
        const waUrl=`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
        if (waWindow) waWindow.location=waUrl; else window.location.href=waUrl;
        showToast('تم تسجيل طلبك بنجاح'); if ($('success-modal')) $('success-modal').style.display='flex';
      } catch(err) { console.error(err); waWindow?.close(); showToast('لم نتمكن من تسجيل الطلب. حاول مجدداً.','error'); }
      finally { showLoader(false); }
    });
  });
}

// لوحة الإدارة
async function initAdminFeatures() {
  let cachedProducts=[], cachedOrders=[], ordersUnsubscribe=null, firstOrdersSnapshot=true;
  window.addImageField=(value='')=>{
    const host=$('images-container'); if(!host)return;
    const wrap=document.createElement('div'); wrap.className='image-input-row';
    const input=document.createElement('input'); input.type='url'; input.className='prod-img-input form-control'; input.placeholder='رابط صورة يبدأ بـ https://'; input.value=value; input.required=host.children.length===0;
    const remove=document.createElement('button'); remove.type='button'; remove.className='btn-danger'; remove.textContent='حذف'; remove.addEventListener('click',()=>{wrap.remove(); if(host.children.length) host.querySelector('input').required=true;});
    wrap.append(input,remove); host.appendChild(wrap);
  };
  const resetProductForm=()=>{ $('add-product-form')?.reset(); $('edit-product-id').value=''; $('images-container').innerHTML=''; window.addImageField(); const h=document.querySelector('#add-product-form h3'); if(h)h.textContent='إضافة منتج جديد'; };
  const renderProducts=()=>{
    const host=$('admin-products-list'); if(!host)return; host.innerHTML='';
    if(!cachedProducts.length){host.innerHTML='<p class="empty-state">لا توجد منتجات بعد.</p>';return;}
    cachedProducts.forEach(p=>{
      const item=document.createElement('div'); item.className='admin-product-item';
      item.innerHTML=`<img src="${escapeHTML(safeImage(p.image))}" alt=""><div class="admin-product-meta"><strong>${escapeHTML(p.name)}</strong><span>${money(p.price)} · ${escapeHTML(p.category||'غير مصنف')} · المخزون: ${Number(p.stock??0)}</span></div><div class="admin-actions"><button type="button" class="btn-secondary edit">تعديل</button><button type="button" class="btn-danger delete">حذف</button></div>`;
      item.querySelector('.edit').addEventListener('click',()=>{ $('prod-name').value=p.name||''; $('prod-price').value=p.price||0; $('prod-desc').value=p.desc||''; $('prod-category').value=p.category||'electronics'; $('prod-stock').value=p.stock??0; $('prod-featured').checked=!!p.featured; $('edit-product-id').value=p.id; $('images-container').innerHTML=''; (p.images?.length?p.images:[p.image]).filter(Boolean).forEach(window.addImageField); document.querySelector('#add-product-form h3').textContent='تعديل المنتج'; $('add-product-form').scrollIntoView({behavior:'smooth'}); });
      item.querySelector('.delete').addEventListener('click',async()=>{ if(!confirm(`هل تريد حذف «${p.name}»؟`))return; showLoader(true); try{await deleteDoc(doc(db,'products',p.id));showToast('تم حذف المنتج');await refreshProducts();}catch(e){console.error(e);showToast('فشل حذف المنتج','error');}finally{showLoader(false);} });
      host.appendChild(item);
    });
  };
  const refreshProducts=async()=>{cachedProducts=await getProducts();renderProducts();};
  const renderStats=()=>{
    const valid=cachedOrders.filter(o=>o.status!=='ملغي');
    $('stat-sales').textContent=money(valid.filter(o=>o.status==='تم التوصيل').reduce((s,o)=>s+(Number(o.total)||0),0));
    $('stat-orders').textContent=cachedOrders.length;
    $('stat-pending').textContent=cachedOrders.filter(o=>['جديد','مؤكد','في التوصيل'].includes(o.status)).length;
    $('stat-delivered').textContent=cachedOrders.filter(o=>o.status==='تم التوصيل').length;
  };
  const renderOrders=()=>{
    const body=$('orders-table-body'); if(!body)return; body.innerHTML='';
    const term=($('orders-search')?.value||'').trim().toLowerCase(); const status=$('orders-status-filter')?.value||'all';
    const filtered=cachedOrders.filter(o=>{const c=o.customer||{};return (status==='all'||o.status===status)&&(!term||`${c.fname||''} ${c.lname||''} ${c.phone||''} ${o.product?.name||''} ${c.wilaya||''}`.toLowerCase().includes(term));});
    if(!filtered.length){body.innerHTML='<tr><td colspan="7" class="empty-state">لا توجد طلبات مطابقة.</td></tr>';return;}
    filtered.forEach(o=>{
      const tr=document.createElement('tr'); const c=o.customer||{}; const p=o.product||{};
      tr.innerHTML=`<td><div class="order-product"><img src="${escapeHTML(safeImage(p.image))}" alt=""><span>${escapeHTML(p.name||'منتج')}</span></div></td><td>${escapeHTML(`${c.fname||''} ${c.lname||''}`)}<br><small>${escapeHTML(c.phone||'')}</small></td><td>${escapeHTML(c.wilaya||'')}</td><td><strong>${money(o.total)}</strong></td><td><span class="status-pill">${escapeHTML(o.status||'جديد')}</span></td><td>${escapeHTML(o.date||o.createdAt||'')}</td><td><button type="button" class="btn-secondary">تعديل</button></td>`;
      tr.querySelector('button').addEventListener('click',()=>openOrderEditor(o)); body.appendChild(tr);
    });
  };
  const renderCustomers=()=>{
    const body=$('customers-table-body'); if(!body)return; body.innerHTML='';
    const groups=new Map();
    cachedOrders.forEach(o=>{const c=o.customer||{};const phone=String(c.phone||'').trim();if(!phone)return; if(!groups.has(phone))groups.set(phone,{phone,name:`${c.fname||''} ${c.lname||''}`.trim(),orders:[]});groups.get(phone).orders.push(o);});
    const term=($('customers-search')?.value||'').trim().toLowerCase();
    const customers=[...groups.values()].filter(c=>`${c.name} ${c.phone}`.toLowerCase().includes(term)).sort((a,b)=>b.orders.length-a.orders.length);
    $('customers-count').textContent=`${groups.size} زبون`;
    if(!customers.length){body.innerHTML='<tr><td colspan="6" class="empty-state">لا يوجد زبائن مسجلون بعد.</td></tr>';return;}
    customers.forEach(c=>{const delivered=c.orders.filter(o=>o.status==='تم التوصيل').reduce((sum,o)=>sum+(Number(o.total)||0),0);const latest=c.orders.slice().sort((a,b)=>new Date(b.createdAt||b.date||0)-new Date(a.createdAt||a.date||0))[0];const tr=document.createElement('tr');tr.innerHTML=`<td>${escapeHTML(c.name||'—')}</td><td dir="ltr">${escapeHTML(c.phone)}</td><td>${c.orders.length}</td><td><strong>${money(delivered)}</strong></td><td>${escapeHTML(latest?.date||latest?.createdAt||'—')}</td><td><button type="button" class="btn-secondary">عرض السجل</button></td>`;tr.querySelector('button').addEventListener('click',()=>{const host=$('customer-history');host.hidden=false;host.innerHTML=`<div class="panel-header"><h4>سجل ${escapeHTML(c.name||c.phone)}</h4><button class="btn-secondary close-history" type="button">إغلاق</button></div><div class="table-responsive"><table><thead><tr><th>المنتج</th><th>التاريخ</th><th>الإجمالي</th><th>الحالة</th></tr></thead><tbody>${c.orders.slice().sort((a,b)=>new Date(b.createdAt||b.date||0)-new Date(a.createdAt||a.date||0)).map(o=>`<tr><td>${escapeHTML(o.product?.name||'منتج')}</td><td>${escapeHTML(o.date||o.createdAt||'')}</td><td>${money(o.total)}</td><td>${escapeHTML(o.status||'جديد')}</td></tr>`).join('')}</tbody></table></div>`;host.querySelector('.close-history').addEventListener('click',()=>host.hidden=true);host.scrollIntoView({behavior:'smooth',block:'nearest'});});body.appendChild(tr);});
  };
  const enableNotifications=async()=>{if(!('Notification' in window)){showToast('هذا المتصفح لا يدعم إشعارات المتصفح','error');return;}const permission=await Notification.requestPermission();$('notification-status').textContent=permission==='granted'?'مفعّلة':permission==='denied'?'محظورة من المتصفح':'لم يتم السماح';if(permission==='granted')showToast('تم تفعيل إشعارات الطلبات');};
  const notifyNewOrder=(o)=>{if(!('Notification' in window)||Notification.permission!=='granted')return;const c=o.customer||{};new Notification('طلب جديد في المتجر',{body:`${c.fname||''} ${c.lname||''} — ${o.product?.name||'منتج'} — ${money(o.total)}`,icon:'./favicon.ico',tag:o.id});};
  const openOrderEditor=(o)=>{const c=o.customer||{};$('edit-order-id').value=o.id;$('edit-fname').value=c.fname||'';$('edit-lname').value=c.lname||'';$('edit-phone').value=c.phone||'';$('edit-address').value=c.address||'';$('edit-wilaya').value=c.wilaya||'';$('edit-status').value=o.status||'جديد';$('order-edit-modal').style.display='flex';};
  $('add-product-form')?.addEventListener('submit',async e=>{
    e.preventDefault(); showLoader(true); let images=[...document.querySelectorAll('.prod-img-input')].map(x=>x.value.trim()).filter(Boolean);
    try { const uploaded=await uploadProductImages($('prod-image-files')?.files); images=[...images,...uploaded]; } catch(err) { showToast(err.message||'فشل رفع الصور','error'); showLoader(false); return; }
    if(!images.length||images.some(x=>!safeImage(x))){showToast('أضف صورة واحدة على الأقل أو رابطاً صحيحاً','error');showLoader(false);return;}
    const price=Number($('prod-price').value),stock=Math.max(0,Number($('prod-stock').value)||0);
    if(!Number.isFinite(price)||price<=0){showToast('السعر يجب أن يكون أكبر من صفر','error');showLoader(false);return;}
    const data={name:$('prod-name').value.trim(),price,image:images[0],images,desc:$('prod-desc').value.trim(),category:$('prod-category').value,stock,featured:$('prod-featured').checked,active:true};
    if($('edit-product-id').value)data.id=$('edit-product-id').value;
    showLoader(false); if(await saveProduct(data)){resetProductForm();$('prod-image-files').value='';$('image-upload-preview').innerHTML='';await refreshProducts();}
  });
  $('edit-order-form')?.addEventListener('submit',async e=>{
    e.preventDefault(); showLoader(true);
    try{const id=$('edit-order-id').value;await updateDoc(doc(db,'orders',id),{customer:{fname:$('edit-fname').value.trim(),lname:$('edit-lname').value.trim(),phone:$('edit-phone').value.trim(),address:$('edit-address').value.trim(),wilaya:$('edit-wilaya').value.trim()},status:$('edit-status').value,updatedAt:new Date().toISOString()});$('order-edit-modal').style.display='none';showToast('تم تحديث الطلب');await refreshOrders();}
    catch(e){console.error(e);showToast('تعذر تحديث الطلب','error');}finally{showLoader(false);}
  });
  const refreshOrders=async()=>{cachedOrders=await getOrders();renderStats();renderOrders();renderCustomers();if(!ordersUnsubscribe){ordersUnsubscribe=onSnapshot(query(collection(db,'orders'),orderBy('createdAt','desc')),(snap)=>{if(!firstOrdersSnapshot){snap.docChanges().filter(ch=>ch.type==='added').forEach(ch=>notifyNewOrder({id:ch.doc.id,...ch.doc.data()}));}firstOrdersSnapshot=false;cachedOrders=snap.docs.map(d=>({id:d.id,...d.data()}));renderStats();renderOrders();renderCustomers();},err=>{console.error('Live orders listener:',err);showToast('تعذر تشغيل تحديث الطلبات الفوري','error');});}};
  $('orders-search')?.addEventListener('input',renderOrders); $('orders-status-filter')?.addEventListener('change',renderOrders); $('customers-search')?.addEventListener('input',renderCustomers); $('enable-notifications-btn')?.addEventListener('click',enableNotifications); if('Notification' in window)$('notification-status').textContent=Notification.permission==='granted'?'مفعّلة':Notification.permission==='denied'?'محظورة من المتصفح':'غير مفعّلة';
  $('export-btn')?.addEventListener('click',()=>{
    const cols=['التاريخ','الزبون','الهاتف','الولاية','العنوان','المنتج','سعر المنتج','التوصيل','الإجمالي','الحالة'];
    const q=(v)=>`"${String(v??'').replace(/"/g,'""')}"`;
    const rows=cachedOrders.map(o=>[o.date,o.customer?.fname+' '+o.customer?.lname,o.customer?.phone,o.customer?.wilaya,o.customer?.address,o.product?.name,o.product?.price,o.deliveryPrice,o.total,o.status].map(q).join(','));
    const blob=new Blob(['\uFEFF'+[cols.map(q).join(','),...rows].join('\r\n')],{type:'text/csv;charset=utf-8;'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`orders-${new Date().toISOString().slice(0,10)}.csv`;a.click();URL.revokeObjectURL(url);showToast('تم تصدير الطلبات');
  });
  window.closeEditModal=()=>{ $('order-edit-modal').style.display='none'; };
  $('logout-btn')?.addEventListener('click',logout);
  if($('images-container')&&!$('images-container').children.length)window.addImageField();
  $('prod-image-files')?.addEventListener('change',e=>{const host=$('image-upload-preview');host.innerHTML='';[...e.target.files].forEach(file=>{const img=document.createElement('img');img.alt=file.name;img.src=URL.createObjectURL(file);img.onload=()=>URL.revokeObjectURL(img.src);host.appendChild(img);});});
  await Promise.all([refreshProducts(),refreshOrders()]);
}

if ($('admin-content')) {
  $('login-form')?.addEventListener('submit',async e=>{e.preventDefault();showLoader(true);try{await login($('username').value.trim(),$('password').value);}finally{showLoader(false);}});
  let adminStarted=false;
  onAuthStateChanged(auth,user=>{
    if(user){$('login-section').style.display='none';$('admin-content').style.display='block';if(!adminStarted){adminStarted=true;initAdminFeatures().catch(e=>{console.error(e);showToast('حدث خطأ أثناء تحميل لوحة الإدارة','error');});}}
    else{$('login-section').style.display='flex';$('admin-content').style.display='none';adminStarted=false;}
  });
}

// أخفِ شاشة التحميل بعد انتهاء تحميل المستند كحد أقصى
window.addEventListener('load',()=>setTimeout(()=>showLoader(false),500));
