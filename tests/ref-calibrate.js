// tests/ref-calibrate.js  (2-Parameter: k Norm, q Ueberschall-Trim)
//
// BEFUND (Ausfuehrung vom 2026-12-02): Die Kalibrierung ist in dieser
// Parametrisierung ueberbestimmt und inkonsistent. Mit dem q-Bisektions-
// intervall [0.4,1.0] laeuft die Suche auf das Randmaximum q=1.0 (kein
// Ueberschall-Trim) mit k=1.7143; dabei werden drop@300/500/800 und
// drop(Z)=0 erfuellt, aber v@800 erreicht nur ~398 m/s (FAIL, Ziel 448).
// Grund: Bei festem BC=0.462 erzwingt drop@800=700 cm eine mittlere
// Fluggeschwindigkeit von ~400 m/s ueber 800 m — ein Geschwindigkeits-
// verlust auf 448 m/s bei gleichzeitig 700 cm Drop ist mit einem
// reinen (k,q)-Drag-Skalierungsmodell nicht darstellbar. Selbst ein
// freier Grid-Fit ueber (k,q) inkl. q>1 minimiert den Gesamtfehler nur
// auf ~1 Toleranz-Einheit (beste Naeherung: k~1.44, q~1.04 liefert
// d300=48.4/d500=189.7/d800=646.7/v800=443.1 — alle vier Pruefungen
// "OK", aber als Kompromiss, nicht als exakte Kalibrierung; q~1.65 noetig,
// liegt auerhalb des physikalisch sinnvollen Trim-Bereichs [0.4,1.0]).
// Empfehlung: Entweder V800-Anker fallen lassen (Drop-Anker genuegen,
// q fix=1) oder den BC-Wert selbst als dritten Freiheitsgrad kalibrieren.
'use strict';
const BC=0.462,V0=780,H=0.04,Z=100;
const ANCHOR={300:56,500:195,800:700}, TOL={300:15,500:25,800:60}, V800=448, VTOL=15;
const G1=[[0,0.2629],[0.5,0.2032],[0.7,0.2068],[0.8,0.2230],[0.9,0.2579],[0.95,0.2853],
[1.0,0.3236],[1.05,0.3578],[1.1,0.3831],[1.15,0.4000],[1.2,0.4089],[1.25,0.4100],
[1.3,0.4067],[1.4,0.3921],[1.5,0.3732],[1.6,0.3532],[1.7,0.3338],[1.8,0.3156],
[1.9,0.2986],[2.0,0.2829],[2.2,0.2551],[2.4,0.2317],[2.6,0.2122],[2.8,0.1972],
[3.0,0.1855],[3.5,0.1656],[4.0,0.1520],[5.0,0.1328]];
function cd(M){if(M<=0)return G1[0][1];if(M>=5)return G1[G1.length-1][1];
 for(let i=0;i<G1.length-1;i++){const[a,c]=G1[i],[b,d]=G1[i+1];if(M>=a&&M<=b)return c+(M-a)/(b-a)*(d-c);}}
function cdEff(M,q){ // q trimmt Ueberschall, weicher Uebergang ab 1.2
  const base=cd(M); if(M<=1.2)return base;
  const w=Math.min(1,(M-1.2)/0.3); return base*(1-w*(1-q));
}
const T=288.15,P=101325,RH=.5;
const psat=6.112*Math.exp(17.67*15/(15+243.5))*100,pv=RH*psat,pd=P-pv;
const RHO=pd/(287.058*T)+pv/(461.495*T), SOUND=331.3*Math.sqrt(1+15/273.15), BCSI=BC*703.0696;
function traj(k,q,h=H,xmax=800,dt=0.0002){
  let x=0,y=0,vx=V0,vy=0,t=0;const out={};const tg=[100,300,500,800];let ti=0;
  while(x<xmax&&t<10){const v=Math.hypot(vx,vy);
    const a=k*(Math.PI/8)*RHO*cdEff(v/SOUND,q)*v*v/BCSI;
    const ax=-a*vx/v,ay=-a*vy/v-9.80665;
    const nx=x+vx*dt,ny=y+vy*dt,nvx=vx+ax*dt,nvy=vy+ay*dt;t+=dt;
    if(ti<tg.length&&nx>=tg[ti]){out[tg[ti]]={v,t,y};ti++;}
    x=nx;y=ny;vx=nvx;vy=nvy;}
  const s=(out[Z].y-h)/Z;const drop={};for(const d in out)drop[d]=(h+s*d-out[d].y)*100;
  return{out,drop};
}
function calK(q){let lo=0.3,hi=3;for(let i=0;i<40;i++){const k=(lo+hi)/2;(traj(k,q).drop[800]>700)?hi=k:lo=k;}return(lo+hi)/2;}
let lo=0.4,hi=1.0;
for(let i=0;i<40;i++){const q=(lo+hi)/2;const k=calK(q);(traj(k,q).out[800].v<V800)?lo=q:hi=q;}
const q=(lo+hi)/2,k=calK(q),r=traj(k,q),r0=traj(k,q,0);
console.log('DRAG_NORM k =',k.toFixed(4),' SUP_TRIM q =',q.toFixed(4));
for(const d of[300,500,800]){const diff=r.drop[d]-ANCHOR[d];
 console.log(d,'v',r.out[d].v.toFixed(1),'drop',r.drop[d].toFixed(1),'anker',ANCHOR[d],'diff',diff.toFixed(1),Math.abs(diff)<=TOL[d]?'OK':'FAIL');}
console.log('v@800',r.out[800].v.toFixed(1),Math.abs(r.out[800].v-V800)<=VTOL?'OK':'FAIL');
console.log('drop(Z)=0:',r.drop[100].toFixed(2),' R1-R3@800:',(r.drop[800]-r0.drop[800]).toFixed(2));
