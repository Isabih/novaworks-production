import { useEffect, useState, useRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ArrowRight, CheckCircle2, Home, KeyRound, ListPlus, Search, Sparkles, X, Building2, BadgeDollarSign, Crown, MailCheck, ShieldCheck, Play, Pause, RotateCcw } from "lucide-react";
import { subscribeAndSendOtp } from "@/lib/email.functions";
import logo from "@/assets/novaworks-logo.png";

const flows: Record<string, {title:string; text:string; icon:any}[]> = {
  luxury: [
    { title:"Open a Luxury property", text:"Luxury listings are clearly marked with the crown badge. Normal properties never require Luxury Access.", icon:Crown },
    { title:"Request Luxury Access", text:"Enter your name and email in the Luxury Access form, then verify the code sent to your email.", icon:MailCheck },
    { title:"Wait for NOVAWORKS approval", text:"Admin and IT receive the verified request. They review it and approve or decline access.", icon:ShieldCheck },
    { title:"Receive the decision by email", text:"If approved, your email contains a direct property link. If declined, the message includes NOVAWORKS contact details so you can ask for assistance.", icon:MailCheck },
    { title:"Return and book", text:"Open the approved Luxury property, sign in with the same verified customer email, choose an available unit and continue with booking or VIP reservation.", icon:KeyRound },
  ],
  rent: [
    { title:"Tell NOVAWORKS what you need", text:"Choose Rent, then filter by location, property type and bedrooms.", icon:Search },
    { title:"Explore the property", text:"Open a property, compare photos, amenities and location. Buildings show their available apartment/office/studio units; standalone units show their own availability and images.", icon:Building2 },
    { title:"Choose an available apartment", text:"Only currently available, unreserved units are shown. Choose the exact unit code when relevant, review its images and schedule a visit.", icon:KeyRound },
    { title:"Create or sign in to your account", text:"Bookings require a verified customer account. New accounts are verified by email before booking.", icon:Sparkles },
    { title:"Book and choose payment", text:"After the visit, NOVAWORKS guides you through the appropriate reservation or payment process.", icon:BadgeDollarSign },
    { title:"Reception confirms your stay", text:"After payment is received, Reception confirms the booking, the owner and NOVAWORKS staff are notified, and your full customer dashboard is unlocked.", icon:CheckCircle2 },
    { title:"Manage your active stay", text:"Your dashboard shows the live remaining-days countdown, NOVAWORKS contacts, service requests and booking history. To stay longer, request an extension, pay for the extra days and wait for Reception confirmation.", icon:Home },
    { title:"Request a service when needed", text:"During an active stay choose a service such as plumbing, electrical, cleaning or security, set its priority, or choose Other and describe it. You receive email updates as NOVAWORKS handles the request.", icon:ShieldCheck },
  ],
  buy: [
    { title:"Choose Buy", text:"Search properties for sale by type, location and budget.", icon:Search },
    { title:"Review the full property", text:"Inspect media, location, details and the available units where the property contains apartments.", icon:Building2 },
    { title:"Create a verified account", text:"A verified NOVAWORKS customer account keeps your requests, visits and communication together.", icon:Sparkles },
    { title:"Schedule a property visit", text:"Choose a preferred date and time. Our team confirms the viewing and follows up with you.", icon:KeyRound },
    { title:"Complete the purchase process", text:"NOVAWORKS guides the agreement, payment and ownership handover with clear records.", icon:BadgeDollarSign },
  ],
  sell: [
    { title:"Create your account", text:"Sign in or create a verified NOVAWORKS account.", icon:Sparkles },
    { title:"Tell us about the property", text:"Provide ownership, location, property type, optional price and contact information.", icon:Building2 },
    { title:"Add quality media", text:"Upload photos, video, floor plan and 3D tour where available.", icon:ListPlus },
    { title:"NOVAWORKS reviews the listing", text:"The team verifies the property and prepares it for publication.", icon:CheckCircle2 },
    { title:"Start receiving clients", text:"Once published, inquiries and client activity are tracked inside NOVAWORKS.", icon:BadgeDollarSign },
  ],
  list: [
    { title:"Sign in and choose List Property", text:"Your account keeps ownership and communication connected to the listing.", icon:Sparkles },
    { title:"Add property details", text:"Choose whether it is a standalone property, a building with no units yet, or a building with apartments/offices/studios. Enter location, optional price, ownership and initial unit count.", icon:Building2 },
    { title:"Upload property media", text:"Add building/property media first. Staff can then manage each unit code separately and optionally upload unit-specific images.", icon:ListPlus },
    { title:"Submit for verification", text:"NOVAWORKS reviews the listing before it becomes publicly discoverable.", icon:CheckCircle2 },
    { title:"Publish and receive clients", text:"Approved listings can receive inquiries, visit requests and bookings where applicable.", icon:BadgeDollarSign },
  ],
};

const choices = [
  ["rent","I want to rent",KeyRound], ["buy","I want to buy",BadgeDollarSign],
  ["sell","I want to sell",Building2], ["list","I want to list a property",ListPlus],
  ["luxury","How to get Luxury Access",Crown],
] as const;

export function GuidedTour({open,onClose,images=[]}:{open:boolean;onClose:()=>void;images?:string[]}) {
  const subscribe = useServerFn(subscribeAndSendOtp);
  const [kind,setKind]=useState<string|null>(null);
  const [step,setStep]=useState(0);
  const [email,setEmail]=useState("");
  const [done,setDone]=useState(false);
  const [busy,setBusy]=useState(false);
  const [playing,setPlaying]=useState(true);
  const [elapsed,setElapsed]=useState(0);
  const [error,setError]=useState("");
  const panel=useRef<HTMLDivElement>(null);
  const duration=8000;
  const count=kind?flows[kind].length:0;
  useEffect(()=>{if(!open)return;const previous=document.activeElement as HTMLElement|null;const overflow=document.body.style.overflow;document.body.style.overflow="hidden";panel.current?.focus();const key=(e:KeyboardEvent)=>{if(e.key==="Escape"){e.preventDefault();onClose();}if(e.key==="Tab"){const nodes=Array.from(panel.current?.querySelectorAll<HTMLElement>("button:not(:disabled),input:not(:disabled),a[href]")||[]);if(!nodes.length)return;const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&(document.activeElement===first||document.activeElement===panel.current)){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}};document.addEventListener("keydown",key);return()=>{document.body.style.overflow=overflow;document.removeEventListener("keydown",key);previous?.focus();};},[open,onClose]);
  useEffect(()=>{setElapsed(0);},[kind,step]);
  useEffect(()=>{if(!open||!kind||step>=count||!playing)return;const t=window.setInterval(()=>{if(!document.hidden)setElapsed(v=>Math.min(duration,v+100));},100);return()=>clearInterval(t);},[open,kind,step,count,playing]);
  useEffect(()=>{if(open&&playing&&kind&&step<count&&elapsed>=duration){setElapsed(0);setStep(v=>v+1);}},[elapsed,open,playing,kind,step,count]);

  useEffect(()=>{ if(!open){ setKind(null); setStep(0); setDone(false); setBusy(false); setEmail(""); setError(""); setPlaying(true); setElapsed(0); } },[open]);
  useEffect(()=>{ if(!done) return; const t=setTimeout(()=>{ onClose(); window.location.href="/"; },2200); return()=>clearTimeout(t); },[done,onClose]);
  if(!open) return null;
  const steps=kind?flows[kind]:[];
  const finish=!!kind && step>=steps.length;
  const progress=kind?Math.min(100,((Math.min(step,steps.length)+1)/(steps.length+1))*100):7;

  return <div className="fixed inset-0 z-[120] grid place-items-center overflow-hidden bg-[#08090b]/95 p-2 backdrop-blur-xl md:p-5">
    <div className="pointer-events-none absolute -left-20 top-[5%] h-[260px] w-[260px] rounded-full bg-gold/18 blur-[90px] animate-pulse"/>
    <div className="pointer-events-none absolute -right-24 bottom-[2%] h-[300px] w-[300px] rounded-full bg-amber-200/12 blur-[100px]"/>
    <div className="pointer-events-none absolute inset-0 opacity-[.15]" style={{backgroundImage:"radial-gradient(circle at 1px 1px, white 1px, transparent 0)",backgroundSize:"28px 28px"}}/>

    <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label="NOVAWORKS cinematic guided tour" className="nw-cinema relative w-full max-w-[1000px] max-h-[94dvh] overflow-y-auto rounded-[22px] border border-gold/35 bg-[#101114] text-white shadow-2xl outline-none">
      <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-gold/15 to-transparent"/>
      <div className="h-1.5 bg-black/5"><div className="h-full bg-gradient-to-r from-[#f9d999] via-gold to-[#b57828] transition-all duration-700 ease-out" style={{width:`${progress}%`}}/></div>
      <button onClick={onClose} aria-label="Close tour" className="sticky top-2 z-40 ml-auto mr-2 mt-2 grid h-9 w-9 place-items-center rounded-full border border-black/15 bg-white text-black p-0 shadow-lg hover:rotate-90 transition duration-300"><X className="h-4 w-4"/></button>

      <div className="relative px-5 pb-5 pt-1 md:px-6 md:pb-6">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-gold/25 bg-gold/10 px-3 py-1.5 text-[9px] font-bold uppercase tracking-[.2em] text-gold"><Sparkles className="h-4 w-4 animate-pulse"/> NOVAWORKS guided tour</div>
        <div className="mb-4 flex items-center gap-3 rounded-xl border border-gold/20 bg-white/5 p-2.5 shadow-sm"><div className="relative shrink-0"><img src={logo} alt="NOVA AI guide" className="h-10 w-10 rounded-xl object-cover ring-1 ring-gold/30"/><span className="absolute -right-1 -bottom-1 h-3 w-3 rounded-full bg-gold ring-2 ring-white animate-pulse"/></div><div><div className="text-xs font-bold uppercase tracking-[.16em] text-[#8f5c17]">NOVA Guide</div><div className="text-xs leading-5 text-white/70">Example: choose <b>Rent</b> and I’ll show you how to find a property and schedule a viewing.</div></div></div>
        {!kind ? <>
          <h2 className="max-w-xl font-display text-2xl leading-tight md:text-3xl">Your property journey, made simple.</h2>
          <p className="mt-2 max-w-xl text-xs leading-5 text-white/65">Tell us what you want to do and we will guide you through the exact NOVAWORKS path.</p>
          <div className="mt-5 grid gap-2 sm:grid-cols-2">{choices.map(([k,l,I])=><button key={k} onClick={()=>{setKind(k);setStep(0);setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches)}} className="group relative overflow-hidden rounded-xl border border-white/10 bg-white/10 p-3 text-left shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-gold/55 hover:shadow-md"><div className="absolute right-[-22px] top-[-22px] h-24 w-24 rounded-full bg-gold/8 transition group-hover:scale-150"/><div className="mb-2 grid h-8 w-8 place-items-center rounded-lg bg-noir-deep text-gold shadow"><I className="h-4 w-4"/></div><b className="text-sm">{l}</b><div className="mt-1 text-[10px] text-white/55">{flows[k].length} scenes · {flows[k].length*8}s</div></button>)}</div>
        </> : !finish ? <>
          <div className="text-[11px] font-semibold uppercase tracking-[.2em] text-white/50">Step {step+1} of {steps.length}</div>
          <div key={`${kind}-${step}`} className="mt-3 nw-scene"><div className="relative mb-5 h-52 overflow-hidden rounded-2xl border border-gold/25 bg-[#201b15] sm:h-72">{images.length>0&&<img src={images[step%images.length]} alt="" className="nw-pan absolute inset-0 h-full w-full object-cover" style={{animationPlayState:playing?"running":"paused"}}/>}<div className="absolute inset-0 bg-gradient-to-t from-black via-black/35 to-black/10"/><div className="absolute inset-0 flex items-end justify-center p-5"><div className="nw-float w-full max-w-sm rounded-xl border border-gold/40 bg-black/75 p-4 shadow-xl backdrop-blur-md" style={{animationPlayState:playing?"running":"paused"}}><div className="mb-3 text-[10px] uppercase tracking-widest text-gold">Illustrative walkthrough</div><div className="flex items-center gap-3">{(()=>{const I=steps[step].icon;return <I className="h-7 w-7 shrink-0 text-gold"/>})()}<span className="font-semibold">{steps[step].title}</span></div><div className="mt-4 flex gap-2">{steps.map((_,i)=><div key={i} className={`h-1.5 flex-1 rounded-full ${i<=step?"bg-gold":"bg-white/20"}`}/>)}</div></div></div></div><div className="mb-4 flex gap-1">{steps.map((_,i)=><button key={i} aria-label={`Go to scene ${i+1}`} onClick={()=>{setElapsed(0);setStep(i)}} className="h-4 flex-1 overflow-hidden rounded bg-white/10"><div className="h-full bg-gold" style={{width:`${i<step?100:i===step?elapsed/duration*100:0}%`}}/></button>)}</div>
            {(() => { const I=steps[step].icon; return <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-noir-deep to-[#33240f] text-gold shadow-[0_14px_35px_rgba(0,0,0,.22)]"><I className="h-5 w-5"/></div> })()}
            <h2 className="max-w-2xl font-display text-2xl md:text-3xl">{steps[step].title}</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/75">{steps[step].text}</p>
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3"><button aria-label={playing?"Pause tour":"Play tour"} onClick={()=>setPlaying(v=>!v)} className="rounded-xl border border-white/20 p-3">{playing?<Pause className="h-4 w-4"/>:<Play className="h-4 w-4"/>}</button><button aria-label="Replay tour" onClick={()=>{setStep(0);setElapsed(0)}} className="rounded-xl border border-white/20 p-3"><RotateCcw className="h-4 w-4"/></button><button onClick={()=>step?setStep(step-1):setKind(null)} className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-sm font-semibold hover:bg-white/20"><ArrowLeft className="h-4 w-4"/>Back</button><button onClick={()=>setStep(step+1)} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-gold-soft to-gold px-6 py-3 text-sm font-bold text-noir-deep shadow-lg transition hover:-translate-y-0.5">Continue<ArrowRight className="h-4 w-4"/></button></div>
        </> : done ? <div className="py-5 text-center animate-in zoom-in-90 fade-in duration-500"><div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-500/10 ring-8 ring-emerald-500/5"><CheckCircle2 className="h-8 w-8 text-emerald-600"/></div><h2 className="mt-4 font-display text-2xl">Thank you for joining us.</h2><p className="mt-2 text-noir/55">Your subscription is active. Taking you back home…</p><div className="mx-auto mt-7 h-1.5 w-48 overflow-hidden rounded-full bg-black/5"><div className="h-full w-full origin-left animate-[tourThanks_2.2s_linear] bg-gradient-to-r from-gold to-emerald-500"/></div></div> : <>
          <div className="grid h-16 w-16 place-items-center rounded-2xl bg-emerald-500/10 text-emerald-600"><CheckCircle2 className="h-8 w-8"/></div>
          <h2 className="mt-4 font-display text-2xl md:text-3xl">You are ready.</h2><p className="mt-3 max-w-xl text-noir/55">Get notified when NOVAWORKS publishes new properties and selected opportunities.</p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row"><input className="input-luxe flex-1 bg-white/70" type="email" placeholder="you@email.com" value={email} onChange={e=>setEmail(e.target.value)}/><button disabled={busy||!email} onClick={async()=>{if(!email)return;setBusy(true);try{setError("");await subscribe({data:{email}});setDone(true)}catch{setError("Subscription failed. Please try again.")}finally{setBusy(false)}}} className="rounded-xl bg-noir-deep px-6 py-3 font-semibold text-white disabled:opacity-50">{busy?"Subscribing…":"Subscribe"}</button></div>
          {error&&<p role="alert" className="mt-2 text-rose-300">{error}</p>}<button onClick={()=>{onClose();location.href="/"}} className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-gold-dark"><Home className="h-4 w-4"/>Skip subscription and return home</button>
        </>}
      </div>
    </div>
    <style>{`@keyframes nwPan{from{transform:scale(1)}to{transform:scale(1.12)}} @keyframes nwFloat{from{opacity:0;transform:translateY(24px) scale(.96)}to{opacity:1;transform:none}} .nw-pan{animation:nwPan 8s linear both}.nw-float{animation:nwFloat .8s ease-out both}@media(prefers-reduced-motion:reduce){.nw-cinema *{animation:none!important;transition:none!important}} @keyframes tourThanks{from{transform:scaleX(0)}to{transform:scaleX(1)}}`}</style>
  </div>;
}
