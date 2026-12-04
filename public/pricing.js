/* Цена за штуку с учётом ступеней (tiers) — те же правила, что и на сервере. */
function tierList(p){return (Array.isArray(p&&p.tiers)?p.tiers:[]).map(t=>({min:Math.floor(+t.min),price:+t.price})).filter(t=>t.min>1&&t.price>0).sort((a,b)=>a.min-b.min)}
function tierPrice(p,q){let u=+p.price||0;for(const t of tierList(p)){if(q>=t.min)u=t.price}return u}
function tierNext(p,q){return tierList(p).find(t=>t.min>q)||null}
