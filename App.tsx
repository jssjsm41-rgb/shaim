
import React, { useState, useEffect, useRef } from 'react';
import { 
  Timer as ClockIcon, Trophy, Zap, Shield, Sparkles, 
  RotateCcw, Play, ChevronRight, Info, BrainCircuit, 
  CheckCircle2, XCircle, ShoppingBag, ArrowRight, 
  Coins, PlayCircle, Star, Undo2, Settings, Volume2, VolumeX, Languages
} from 'lucide-react';
import { Question, GameStatus, Lifelines, Language } from './types';
import { fetchNewQuestion } from './geminiService';

const translations = {
  ar: {
    title: "تحدي العباقرة",
    subtitle: "نخبة مسابقات المعلومات العامة",
    play: "العب الآن",
    shop: "المتجر الملكي",
    level: "المستوى",
    score: "النقاط",
    coins: "عملة",
    seconds: "ثانية",
    loading: "جاري جلب المعلومات...",
    next: "التحدي التالي",
    didYouKnow: "هل تعلم؟",
    gameOver: "انتهى الوقت!",
    finalScore: "النتيجة النهائية",
    retry: "إعادة المحاولة",
    settings: "الإعدادات",
    mute: "كتم الصوت",
    unmute: "تشغيل الصوت",
    language: "اللغة",
    back: "رجوع",
    reward: "عملات مجانية",
    watchingAd: "جاري معالجة المكافأة..."
  },
  en: {
    title: "Elite Trivia",
    subtitle: "Premium Knowledge Challenge",
    play: "Play Now",
    shop: "Royal Shop",
    level: "Level",
    score: "Score",
    coins: "Coins",
    seconds: "Secs",
    loading: "Fetching Data...",
    next: "Next Challenge",
    didYouKnow: "Did You Know?",
    gameOver: "Game Over!",
    finalScore: "Final Score",
    retry: "Try Again",
    settings: "Settings",
    mute: "Mute",
    unmute: "Unmute",
    language: "Language",
    back: "Back",
    reward: "Free Coins",
    watchingAd: "Processing Reward..."
  }
};

const useAudio = (isMuted: boolean) => {
  const audioCtx = useRef<AudioContext | null>(null);

  const init = () => {
    if (!audioCtx.current) audioCtx.current = new (window.AudioContext || (window as any).webkitAudioContext)();
  };

  const playSound = (type: 'click' | 'success' | 'fail' | 'coin' | 'tick') => {
    if (isMuted) return;
    init();
    if (!audioCtx.current) return;
    const now = audioCtx.current.currentTime;

    const createOsc = (freq: number, startTime: number, duration: number, vol: number, wave: OscillatorType = 'sine') => {
      const osc = audioCtx.current!.createOscillator();
      const gain = audioCtx.current!.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.current!.destination);
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, startTime);
      gain.gain.setValueAtTime(vol, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
      osc.start(startTime);
      osc.stop(startTime + duration);
    };

    if (type === 'click') createOsc(600, now, 0.05, 0.1);
    if (type === 'tick') createOsc(1000, now, 0.02, 0.05);
    if (type === 'success') {
      createOsc(440, now, 0.1, 0.2, 'triangle');
      createOsc(554, now + 0.05, 0.1, 0.2, 'triangle');
      createOsc(659, now + 0.1, 0.2, 0.2, 'triangle');
    }
    if (type === 'fail') {
      createOsc(220, now, 0.2, 0.2, 'sawtooth');
      createOsc(110, now + 0.1, 0.3, 0.2, 'sawtooth');
    }
    if (type === 'coin') {
      createOsc(1000, now, 0.1, 0.1, 'sine');
      createOsc(1500, now + 0.05, 0.2, 0.1, 'sine');
    }
  };

  return { playSound };
};

const App: React.FC = () => {
  const [lang, setLang] = useState<Language>('ar');
  const [isMuted, setIsMuted] = useState(false);
  const { playSound } = useAudio(isMuted);
  const [status, setStatus] = useState<GameStatus>(GameStatus.IDLE);
  const [score, setScore] = useState(0);
  const [coins, setCoins] = useState(500);
  const [totalCorrect, setTotalCorrect] = useState(0);
  const [timeLeft, setTimeLeft] = useState(25);
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<'A' | 'B' | 'C' | 'D' | null>(null);
  const [hiddenOptions, setHiddenOptions] = useState<string[]>([]);
  const [lifelines, setLifelines] = useState<Lifelines>({ fiftyFifty: 3, timeFreeze: 2, skip: 2 });
  const [isTimeFrozen, setIsTimeFrozen] = useState(false);
  
  const timerRef = useRef<any>(null);
  const t = translations[lang];

  const level = Math.floor(totalCorrect / 30) + 1;

  const loadNextQuestion = async (lvl: number) => {
    setStatus(GameStatus.LOADING);
    setSelectedAnswer(null);
    setHiddenOptions([]);
    setIsTimeFrozen(false);
    setTimeLeft(25);
    try {
      const q = await fetchNewQuestion(lvl, lang);
      setCurrentQuestion(q);
      setStatus(GameStatus.PLAYING);
    } catch {
      setStatus(GameStatus.IDLE);
    }
  };

  const handleAnswer = (choice: 'A' | 'B' | 'C' | 'D') => {
    if (status !== GameStatus.PLAYING || selectedAnswer) return;
    setSelectedAnswer(choice);
    const isCorrect = choice === currentQuestion?.correctAnswer;
    
    if (isCorrect) {
      playSound('success');
      setScore(prev => prev + (level * 100));
      setTotalCorrect(prev => prev + 1);
      setCoins(prev => prev + 15);
      setTimeout(() => setStatus(GameStatus.SHOWING_RESULT), 500);
    } else {
      playSound('fail');
      setTimeout(() => setStatus(GameStatus.GAMEOVER), 500);
    }
    if (timerRef.current) clearInterval(timerRef.current);
  };

  useEffect(() => {
    if (status === GameStatus.PLAYING && timeLeft > 0 && !isTimeFrozen) {
      timerRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            playSound('fail');
            setStatus(GameStatus.GAMEOVER);
            return 0;
          }
          if (prev <= 5) playSound('tick');
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timerRef.current);
  }, [status, timeLeft, isTimeFrozen]);

  const toggleLang = () => {
    playSound('click');
    setLang(prev => prev === 'ar' ? 'en' : 'ar');
  };

  return (
    <div className={`min-h-screen flex items-center justify-center bg-black font-sans text-white ${lang === 'en' ? 'ltr' : 'rtl'}`} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="phone-container">
        
        {/* Header - Fixed Height */}
        <div className="pt-8 px-6 pb-4 bg-[#0a0a0a] flex flex-col gap-4">
          <div className="flex justify-between items-center">
            <div className="flex flex-col">
              <p className="text-[10px] font-black text-indigo-500 uppercase tracking-widest">{t.level}</p>
              <h3 className="text-2xl font-black">{level}</h3>
            </div>
            
            <div className="flex items-center gap-2">
               <button onClick={() => { playSound('click'); setStatus(GameStatus.SHOP); }} className="bg-yellow-500/10 px-3 py-1.5 rounded-xl border border-yellow-500/20 flex items-center gap-2 shadow-lg active:scale-95 transition-transform">
                  <Coins className="w-4 h-4 text-yellow-500" />
                  <span className="text-sm font-black text-yellow-400">{coins}</span>
               </button>
            </div>

            <div className="flex flex-col items-end">
              <p className="text-[10px] font-black text-emerald-500 uppercase tracking-widest">{t.score}</p>
              <h3 className="text-2xl font-black">{score.toLocaleString()}</h3>
            </div>
          </div>

          {/* Timer - Hidden on landing page (IDLE) or Settings */}
          {status !== GameStatus.IDLE && status !== GameStatus.LOADING && status !== GameStatus.SETTINGS && (
            <div className="relative h-4 w-full bg-white/5 rounded-full overflow-hidden p-0.5">
              <div 
                className={`h-full rounded-full transition-all duration-1000 ${
                  timeLeft < 6 ? 'bg-rose-500' : 'bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-500'
                }`} 
                style={{ width: `${(timeLeft / 25) * 100}%` }}
              ></div>
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <span className="text-[9px] font-black text-white">{timeLeft} {t.seconds}</span>
              </div>
            </div>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 p-6 flex flex-col relative overflow-y-auto custom-scrollbar pb-24">
          
          {status === GameStatus.IDLE && (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-10 animate-in fade-in zoom-in duration-500">
              <div className="relative">
                <div className="absolute inset-0 bg-indigo-500 rounded-full blur-[100px] opacity-10"></div>
                <BrainCircuit className="w-32 h-32 text-indigo-500 relative z-10 animate-float" />
              </div>
              <div className="space-y-2">
                <h1 className="text-4xl font-black text-white">{t.title}</h1>
                <p className="text-slate-500 font-bold tracking-widest uppercase text-[9px]">{t.subtitle}</p>
              </div>
              <div className="flex flex-col w-full gap-3 max-w-xs mx-auto">
                <button 
                  onClick={() => { playSound('click'); loadNextQuestion(level); }}
                  className="w-full py-5 bg-indigo-600 rounded-[1.5rem] text-xl font-black shadow-xl hover:bg-indigo-500 active:scale-95 transition-all flex items-center justify-center gap-3 group"
                >
                  {t.play} <Play className={`w-5 h-5 fill-current ${lang === 'ar' ? 'rotate-180' : ''}`} />
                </button>
                <div className="grid grid-cols-2 gap-3">
                  <button onClick={() => { playSound('click'); setStatus(GameStatus.SHOP); }} className="py-4 bg-[#111] border border-white/5 rounded-[1.2rem] text-xs font-black flex items-center justify-center gap-2 text-slate-300 active:scale-95">
                    <ShoppingBag className="w-4 h-4 text-yellow-500" /> {t.shop}
                  </button>
                  <button onClick={() => { playSound('click'); setStatus(GameStatus.SETTINGS); }} className="py-4 bg-[#111] border border-white/5 rounded-[1.2rem] text-xs font-black flex items-center justify-center gap-2 text-slate-300 active:scale-95">
                    <Settings className="w-4 h-4 text-indigo-500" /> {t.settings}
                  </button>
                </div>
              </div>
            </div>
          )}

          {status === GameStatus.SETTINGS && (
            <div className="h-full flex flex-col animate-in slide-in-from-top-full duration-300">
              <div className="flex items-center justify-between mb-8">
                <button onClick={() => { playSound('click'); setStatus(GameStatus.IDLE); }} className="p-3 bg-white/5 rounded-2xl active:scale-90">
                  <Undo2 className="w-6 h-6" />
                </button>
                <h2 className="text-2xl font-black text-indigo-400">{t.settings}</h2>
                <div className="w-12"></div>
              </div>
              <div className="space-y-4 max-w-sm mx-auto w-full">
                <button onClick={() => { setIsMuted(!isMuted); playSound('click'); }} className="w-full p-5 bg-[#111] rounded-[1.5rem] flex items-center justify-between border border-white/5 active:scale-[0.98]">
                  <div className="flex items-center gap-4">
                    {isMuted ? <VolumeX className="text-rose-500" /> : <Volume2 className="text-emerald-500" />}
                    <span className="font-black text-sm">{isMuted ? t.unmute : t.mute}</span>
                  </div>
                  <div className={`w-10 h-5 rounded-full transition-colors relative ${isMuted ? 'bg-slate-700' : 'bg-emerald-600'}`}>
                    <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${isMuted ? 'right-1' : 'left-1'}`}></div>
                  </div>
                </button>
                <button onClick={toggleLang} className="w-full p-5 bg-[#111] rounded-[1.5rem] flex items-center justify-between border border-white/5 active:scale-[0.98]">
                  <div className="flex items-center gap-4">
                    <Languages className="text-indigo-500" />
                    <span className="font-black text-sm">{t.language}</span>
                  </div>
                  <span className="bg-indigo-600 px-3 py-1 rounded-lg text-[10px] font-black uppercase">{lang === 'ar' ? 'العربية' : 'English'}</span>
                </button>
              </div>
            </div>
          )}

          {status === GameStatus.LOADING && (
            <div className="h-full flex flex-col items-center justify-center space-y-6">
              <div className="w-16 h-16 border-[6px] border-indigo-500/10 border-t-indigo-500 rounded-full animate-spin"></div>
              <p className="font-black text-indigo-400 uppercase tracking-widest text-[10px] animate-pulse">{t.loading}</p>
            </div>
          )}

          {status === GameStatus.SHOP && (
            <div className="h-full flex flex-col animate-in slide-in-from-left-full duration-300">
               <div className="flex items-center justify-between mb-6">
                <button onClick={() => { playSound('click'); setStatus(GameStatus.IDLE); }} className="p-3 bg-white/5 rounded-2xl active:scale-90">
                  <Undo2 className="w-6 h-6" />
                </button>
                <h2 className="text-2xl font-black text-indigo-400">{t.shop}</h2>
                <div className="w-12"></div>
              </div>
              <div className="space-y-4">
                 <div className="bg-[#1a1033] p-6 rounded-[2rem] border border-white/5 flex justify-between items-center">
                   <div>
                     <p className="text-indigo-400 font-black text-[10px] uppercase mb-1">{t.score}</p>
                     <p className="text-3xl font-black">{coins} <Coins className="inline w-5 h-5 text-yellow-500" /></p>
                   </div>
                </div>
                {[
                  { id: 'fiftyFifty', name: lang === 'ar' ? 'حذف إجابتين' : '50:50', price: 150, icon: <Zap className="w-5 h-5" /> },
                  { id: 'timeFreeze', name: lang === 'ar' ? 'تجميد الوقت' : 'Freeze Time', price: 100, icon: <ClockIcon className="w-5 h-5" /> },
                  { id: 'skip', name: lang === 'ar' ? 'تخطي السؤال' : 'Skip Question', price: 200, icon: <Shield className="w-5 h-5" /> },
                ].map((item) => (
                  <div key={item.id} className="bg-[#111] p-4 rounded-[1.5rem] flex items-center justify-between border border-white/5">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-indigo-500/10 rounded-xl flex items-center justify-center text-indigo-400">{item.icon}</div>
                      <p className="font-black text-sm">{item.name}</p>
                    </div>
                    <button onClick={() => {
                        if(coins >= item.price) { playSound('coin'); setCoins(c => c - item.price); setLifelines(l => ({...l, [item.id]: l[item.id as keyof Lifelines] + 1})); }
                        else playSound('fail');
                    }} className={`px-4 py-2 rounded-xl text-xs font-black active:scale-95 transition-all ${coins >= item.price ? 'bg-indigo-600 text-white' : 'bg-white/5 text-white/20'}`}>{item.price} 🪙</button>
                  </div>
                ))}
                <button onClick={() => {
                    playSound('click');
                    setStatus(GameStatus.WATCHING_AD);
                    setTimeout(() => { setCoins(c => c + 100); playSound('coin'); setStatus(GameStatus.SHOP); }, 5500);
                }} className="w-full bg-emerald-600/5 border-2 border-dashed border-emerald-500/20 p-6 rounded-[2rem] flex flex-col items-center gap-2 active:scale-95 transition-all">
                   <PlayCircle className="w-6 h-6 text-emerald-400" />
                   <div className="text-center">
                      <p className="font-black text-emerald-400 text-sm">{t.reward}</p>
                      <p className="text-[9px] opacity-60 uppercase font-bold tracking-widest">+100 {t.coins}</p>
                   </div>
                </button>
              </div>
            </div>
          )}

          {status === GameStatus.WATCHING_AD && (
            <div className="h-full flex flex-col items-center justify-center space-y-8 animate-in fade-in">
              <div className="w-full max-w-[280px] aspect-video bg-[#111] rounded-[1.5rem] border border-white/5 flex items-center justify-center"><PlayCircle className="w-12 h-12 text-white/10" /></div>
              <div className="w-full max-w-[200px] space-y-4 text-center">
                 <p className="font-black text-emerald-400 uppercase text-[10px] animate-pulse">{t.watchingAd}</p>
                 <div className="h-1.5 bg-white/5 rounded-full overflow-hidden"><div className="h-full bg-emerald-500 animate-ad-bar"></div></div>
              </div>
            </div>
          )}

          {(status === GameStatus.PLAYING || status === GameStatus.SHOWING_RESULT) && currentQuestion && (
            <div className="flex-1 flex flex-col gap-4 animate-in fade-in duration-300">
              <div className="flex justify-between items-center px-1">
                 <div className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span><span className="text-[9px] font-black uppercase text-indigo-400">{currentQuestion.category}</span></div>
                 <div className="bg-yellow-500/10 px-2 py-0.5 rounded border border-yellow-500/20"><span className="text-[9px] font-black uppercase text-yellow-500">{currentQuestion.difficulty}</span></div>
              </div>

              <div className="bg-[#111] border border-white/5 p-6 rounded-[2rem] text-center shadow-lg">
                <h2 className="text-xl font-black leading-snug">{currentQuestion.question}</h2>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {(['A', 'B', 'C', 'D'] as const).map((key) => {
                  const label = currentQuestion.options[key];
                  const isCorrect = key === currentQuestion.correctAnswer;
                  const isSelected = selectedAnswer === key;
                  if (hiddenOptions.includes(key)) return <div key={key} className="h-[60px]"></div>;

                  let style = "flex items-center justify-between px-4 py-4 rounded-[1.2rem] border-2 transition-all duration-200 h-[60px] active:scale-[0.98] ";
                  if (status === GameStatus.SHOWING_RESULT || (selectedAnswer && isSelected)) {
                    if (isCorrect) style += "bg-emerald-500/10 border-emerald-500 text-emerald-400 animate-success-pop";
                    else if (isSelected) style += "bg-rose-500/10 border-rose-500 text-rose-400 animate-shake";
                    else style += "bg-white/5 border-transparent opacity-20";
                  } else {
                    style += isSelected ? "bg-indigo-600 border-indigo-400" : "bg-[#151515] border-white/5";
                  }

                  return (
                    <button key={key} disabled={!!selectedAnswer} onClick={() => handleAnswer(key)} className={style}>
                      <div className="flex items-center gap-3">
                        {status === GameStatus.SHOWING_RESULT && isCorrect && <CheckCircle2 className="w-5 h-5" />}
                        {status === GameStatus.SHOWING_RESULT && !isCorrect && isSelected && <XCircle className="w-5 h-5" />}
                        <span className="text-sm font-black truncate max-w-[200px]">{label}</span>
                      </div>
                      <span className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-black ${isSelected ? 'bg-white text-black' : 'bg-white/10'}`}>{key}</span>
                    </button>
                  );
                })}
              </div>

              {status === GameStatus.SHOWING_RESULT && (
                <div className="space-y-3 animate-in slide-in-from-bottom-4">
                  <div className="bg-[#151515] border border-white/5 p-4 rounded-[1.5rem]">
                    <p className="text-[9px] font-black uppercase text-indigo-400 mb-1">{t.didYouKnow}</p>
                    <p className="text-xs text-slate-400 font-bold leading-relaxed">{currentQuestion.explanation}</p>
                  </div>
                  <button onClick={() => { playSound('click'); loadNextQuestion(level); }} className="w-full bg-emerald-600 py-4 rounded-[1.2rem] font-black text-lg flex items-center justify-center gap-3 active:scale-95 transition-transform">
                    {t.next} <ChevronRight className={`w-5 h-5 ${lang === 'ar' ? 'rotate-180' : ''}`} />
                  </button>
                </div>
              )}

              {status === GameStatus.PLAYING && (
                <div className="flex justify-between px-1 mt-auto">
                  {[
                    { id: 'fiftyFifty', icon: <Zap className="w-5 h-5" />, title: '50:50' },
                    { id: 'timeFreeze', icon: <ClockIcon className="w-5 h-5" />, title: lang === 'ar' ? 'تجميد' : 'Freeze' },
                    { id: 'skip', icon: <Shield className="w-5 h-5" />, title: lang === 'ar' ? 'تخطي' : 'Skip' },
                  ].map((btn) => (
                    <button key={btn.id} onClick={() => {
                        if (lifelines[btn.id as keyof Lifelines] > 0) {
                          playSound('click');
                          if (btn.id === 'fiftyFifty') setHiddenOptions(Object.keys(currentQuestion!.options).filter(k => k !== currentQuestion!.correctAnswer).sort(() => 0.5 - Math.random()).slice(0, 2));
                          if (btn.id === 'timeFreeze') setIsTimeFrozen(true);
                          if (btn.id === 'skip') loadNextQuestion(level);
                          setLifelines(l => ({...l, [btn.id]: l[btn.id as keyof Lifelines] - 1}));
                        } else { playSound('fail'); setStatus(GameStatus.SHOP); }
                      }} className="flex flex-col items-center gap-2">
                      <div className={`w-14 h-14 bg-[#111] border-2 rounded-2xl flex items-center justify-center relative active:scale-90 transition-all ${lifelines[btn.id as keyof Lifelines] > 0 ? 'border-indigo-500/40 text-indigo-400' : 'border-rose-500/20 text-slate-800'}`}>
                        {btn.icon}
                        <div className="absolute -top-2 -right-2 bg-indigo-600 text-white text-[9px] font-black w-6 h-6 rounded-full flex items-center justify-center border-4 border-[#0a0a0a]">{lifelines[btn.id as keyof Lifelines]}</div>
                      </div>
                      <span className="text-[8px] font-black uppercase opacity-40">{btn.title}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {status === GameStatus.GAMEOVER && (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-8 animate-in slide-in-from-bottom-8 duration-500">
              <div className="w-24 h-24 bg-rose-500/10 border-[4px] border-rose-500 rounded-full flex items-center justify-center"><Trophy className="w-12 h-12 text-rose-500" /></div>
              <div className="space-y-4 w-full max-w-xs">
                <h2 className="text-3xl font-black">{t.gameOver}</h2>
                <div className="bg-[#111] p-6 rounded-[2rem] border border-white/5 space-y-6">
                  <div><p className="text-slate-600 text-[9px] font-black uppercase mb-1">{t.finalScore}</p><p className="text-5xl font-black text-yellow-500">{score.toLocaleString()}</p></div>
                  <div className="flex justify-center gap-8 border-t border-white/5 pt-6">
                    <div><p className="text-slate-600 text-[8px] font-black mb-1">{t.level}</p><p className="text-xl font-black">{level}</p></div>
                    <div><p className="text-slate-600 text-[8px] font-black mb-1">OK</p><p className="text-xl font-black">{totalCorrect}</p></div>
                  </div>
                </div>
              </div>
              <button onClick={() => { playSound('click'); setScore(0); setTotalCorrect(0); loadNextQuestion(1); }} className="w-full max-w-xs bg-white text-black py-5 rounded-[1.2rem] text-lg font-black active:scale-95 transition-transform flex items-center justify-center gap-3">
                <RotateCcw className="w-5 h-5" /> {t.retry}
              </button>
            </div>
          )}
        </div>

        {/* Bottom Navigation - Fixed Height */}
        <div className="fixed bottom-0 left-0 right-0 h-20 bg-black/90 backdrop-blur-xl border-t border-white/5 flex justify-around items-center px-6 z-50 max-w-[450px] mx-auto">
          <button onClick={() => { playSound('click'); setStatus(GameStatus.IDLE); }} className={`p-4 rounded-2xl transition-all active:scale-90 ${status === GameStatus.IDLE || status === GameStatus.PLAYING ? 'bg-indigo-500/10 text-indigo-500' : 'opacity-20'}`}><Play className={`w-6 h-6 fill-current ${lang === 'ar' ? 'rotate-180' : ''}`} /></button>
          <button onClick={() => { playSound('click'); setStatus(GameStatus.SHOP); }} className={`p-4 rounded-2xl transition-all active:scale-90 ${status === GameStatus.SHOP ? 'bg-yellow-500/10 text-yellow-500' : 'opacity-20'}`}><ShoppingBag className="w-6 h-6" /></button>
          <button onClick={() => { playSound('click'); setStatus(GameStatus.SETTINGS); }} className={`p-4 rounded-2xl transition-all active:scale-90 ${status === GameStatus.SETTINGS ? 'bg-indigo-500/10 text-indigo-500' : 'opacity-20'}`}><Settings className="w-6 h-6" /></button>
        </div>
      </div>
    </div>
  );
};

export default App;
