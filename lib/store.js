const fs=require('fs');const path=require('path');
const DATA=path.join(__dirname,'..','data');const DB=path.join(DATA,'db.json');const UP=path.join(DATA,'uploads');
fs.mkdirSync(DATA,{recursive:true});fs.mkdirSync(UP,{recursive:true});
const seed={admin:{email:'admin@boyou.ru',passwordHash:require('crypto').createHash('sha256').update('boyou2025').digest('hex'),role:'admin'},
categories:[{id:1,name:'Герметики',slug:'germetiki',icon:'🧴'},{id:2,name:'Праймеры',slug:'primery',icon:'💧'},{id:3,name:'Клеи',slug:'klei',icon:'🧪'},{id:4,name:'Плёнки',slug:'plenki',icon:'🎞️'},{id:5,name:'Инструмент',slug:'instrument',icon:'🧰'},{id:6,name:'Комплекты',slug:'komplekty',icon:'📦'}],
products:[{id:1,categoryId:1,name:'BOYOU 8500',sku:'BY-8500',price:1250,oldPrice:1490,stock:24,weight:'350 г',color:'Чёрный',volume:'310 мл',pack:'1 шт.',short:'Автогерметик для лобового стекла',description:'Профессиональный автогерметик для монтажа и ремонта лобовых стёкол.',image:'',images:[],specs:[['Бренд','BOYOU'],['Назначение','Лобовое стекло']],active:true},
{id:2,categoryId:2,name:'BOYOU 8501',sku:'BY-8501',price:890,oldPrice:null,stock:36,weight:'120 г',color:'Прозрачный',volume:'100 мл',pack:'1 шт.',short:'Праймер для стекла',description:'Праймер для подготовки поверхности перед монтажом стекла.',image:'',images:[],specs:[['Бренд','BOYOU'],['Назначение','Подготовка поверхности']],active:true},
{id:3,categoryId:3,name:'BOYOU 8508',sku:'BY-8508',price:690,oldPrice:null,stock:18,weight:'80 г',color:'Прозрачный',volume:'50 мл',pack:'1 шт.',short:'Клей для зеркала заднего вида',description:'Надёжный клей для установки зеркала заднего вида.',image:'',images:[],specs:[['Бренд','BOYOU'],['Назначение','Зеркало заднего вида']],active:true}],
banners:[{id:1,title:'Профессиональные автогерметики',lead:'Материалы для СТО, детейлинга и оптовых клиентов',image:'',active:true,order:1}],
promoCards:[{id:1,title:'Готовые комплекты',text:'Всё необходимое в одном наборе со скидкой',buttonText:'Смотреть комплекты',buttonUrl:'/catalog.html',image:'',active:true},{id:2,title:'Для профессионалов и бизнеса',text:'Особые условия для СТО, служб доставки и оптовых клиентов',buttonText:'Стать партнёром',buttonUrl:'tel:+79931080611',image:'',active:true},{id:3,title:'Техническая поддержка',text:'Поможем с подбором материалов и решением любых вопросов',buttonText:'Связаться с нами',buttonUrl:'tel:+79931080611',image:'',active:true}],
orders:[],sessions:{}};
if(!fs.existsSync(DB))fs.writeFileSync(DB,JSON.stringify(seed,null,2));
function read(){return JSON.parse(fs.readFileSync(DB,'utf8'))}
function write(d){fs.writeFileSync(DB,JSON.stringify(d,null,2))}
function saveImage(dataUrl,prefix){if(!dataUrl)return '';const m=/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/.exec(dataUrl);if(!m)return '';const ext=m[1]==='png'?'png':'jpg';const name=prefix+'-'+Date.now()+'-'+Math.random().toString(36).slice(2,8)+'.'+ext;fs.writeFileSync(path.join(UP,name),Buffer.from(m[2],'base64'));return '/uploads/'+name}
module.exports={read,write,saveImage,UPLOADS:UP};
/* Доп. маршруты заказов для админки (см. lib/extra.js) */
try{require('./extra')}catch(e){console.error('extra.js:',e.message)}
/* Кнопки связи в правом нижнем углу (см. lib/contacts.js) */
try{require('./contacts')}catch(e){console.error('contacts.js:',e.message)}
/* Два языка: русский и китайский (см. lib/i18n.js) */
try{require('./i18n')}catch(e){console.error('i18n.js:',e.message)}
