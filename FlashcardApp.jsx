import React, { useState, useEffect, useRef } from 'react';
import { Volume2, VolumeX, ArrowRight, Calculator, RefreshCw, LayoutGrid, CreditCard, Plus, Minus, X, Equal, Mic, Square, Shuffle } from 'lucide-react';
import { initializeApp } from "firebase/app";
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage, ref as storageRef, uploadBytes, getDownloadURL, listAll } from "firebase/storage";
// Inlined: Ops serves this app under /apps/fact-families, where a "/logo.svg" would not resolve.
import logo from './src/logo.svg?inline';
import KidButton from './src/KidButton.jsx';
import Keypad from './src/Keypad.jsx';
import AnswerBoxes from './src/AnswerBoxes.jsx';
import useTypedAnswer from './src/useTypedAnswer.js';
import ChoicePills from './src/ChoicePills.jsx';
import ConfirmDialog from './src/ConfirmDialog.jsx';
import TestSetup from './src/TestSetup.jsx';
import TestSummary from './src/TestSummary.jsx';
import { OPS, UP_TO, DEFAULT_UP_TO, TEST_LENGTHS } from './src/operations.js';

// --- FIREBASE SETUP ---
let app = null;
let auth = null;
let db = null;
let storage = null;
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';

try {
  const firebaseConfig = JSON.parse(__firebase_config);
  if (firebaseConfig.apiKey) {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    storage = getStorage(app);
  }
} catch (e) {
  console.warn("Firebase not configured, running in offline mode:", e.message);
}

// --- CUSTOM ICONS ---

const ColoredChartIcon = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="filter drop-shadow-sm" aria-hidden="true">
    <rect x="3" y="12" width="5" height="8" rx="1" fill="#F43F5E" />
    <rect x="9.5" y="7" width="5" height="13" rx="1" fill="#F59E0B" />
    <rect x="16" y="3" width="5" height="17" rx="1" fill="#10B981" />
    <path d="M2 21H22" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const DivideIcon = ({ size = 24, className = "" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <circle cx="12" cy="6" r="1" fill="currentColor" stroke="none" />
    <line x1="5" y1="12" x2="19" y2="12" />
    <circle cx="12" cy="18" r="1" fill="currentColor" stroke="none" />
  </svg>
);

// --- DATA GENERATION LOGIC ---

const generateId = () => Math.random().toString(36).substr(2, 9);

// Grammar helper
const pluralize = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`;

// Hook for Speech (TTS + Custom Audio)
const useSpeech = (customAudioMap, refreshAudioURLs) => {
  const [voices, setVoices] = useState([]);
  const [selectedVoice, setSelectedVoice] = useState(null);
  const [enabled, setEnabled] = useState(true);
  const audioRef = useRef(new Audio());

  // Use a ref to always have access to the latest customAudioMap
  const customAudioMapRef = useRef(customAudioMap);
  useEffect(() => {
    customAudioMapRef.current = customAudioMap;
  }, [customAudioMap]);

  useEffect(() => {
    const loadVoices = () => {
      const available = window.speechSynthesis.getVoices();
      setVoices(available);
      const preferred = available.find(v => v.name.includes('Google US English')) ||
                        available.find(v => v.lang.startsWith('en-US')) ||
                        available.find(v => v.lang.startsWith('en'));
      setSelectedVoice(preferred);
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }, []);

  const playAudio = async (text, customKey) => {
    if (!enabled) return;

    // Stop any currently playing audio
    window.speechSynthesis.cancel();
    audioRef.current.pause();

    // Use ref to get the latest customAudioMap
    const audioMap = customAudioMapRef.current;
    console.log("🔊 playAudio called - customKey:", customKey, "hasCustom:", !!audioMap[customKey], "totalCustom:", Object.keys(audioMap).length);

    // Check for custom audio first
    if (customKey && audioMap[customKey]) {
      try {
        console.log("▶️ Playing custom audio for:", customKey);
        audioRef.current.src = audioMap[customKey];

        // Add error handler for automatic retry with fresh URL
        audioRef.current.onerror = async (err) => {
          console.warn("⚠️ Audio playback failed for:", customKey, "- Attempting to refresh URL and retry...");

          // Refresh URLs and retry once
          if (refreshAudioURLs) {
            await refreshAudioURLs();
            const updatedMap = customAudioMapRef.current;

            if (updatedMap[customKey]) {
              console.log("🔄 Retrying with fresh URL for:", customKey);
              audioRef.current.src = updatedMap[customKey];
              try {
                await audioRef.current.play();
                console.log("✅ Retry successful for:", customKey);
              } catch (retryErr) {
                console.error("❌ Retry failed for:", customKey, retryErr);
                // Fallback to TTS
                playTTS(text);
              }
            } else {
              console.warn("⚠️ No URL available after refresh, falling back to TTS");
              playTTS(text);
            }
          } else {
            console.warn("⚠️ No refresh function available, falling back to TTS");
            playTTS(text);
          }
        };

        await audioRef.current.play();
        return;
      } catch (e) {
        console.error("❌ Error playing custom audio:", e);
        // Will fall through to TTS
      }
    }

    // Fallback to TTS
    playTTS(text);
  };

  const playTTS = (text) => {
    console.log("🗣️ Falling back to TTS for:", text);
    if (!text) return;
    const utterance = new SpeechSynthesisUtterance(text);
    if (selectedVoice) utterance.voice = selectedVoice;
    utterance.rate = 0.9;
    utterance.pitch = 1;
    window.speechSynthesis.speak(utterance);
  };

  return { playAudio, enabled, setEnabled };
};

const generateDeck = (mode, max) => {
  const cards = [];
  const min = 1;

  for (let i = min; i <= max; i++) {
    for (let j = i; j <= max; j++) {

      const sum = i + j;
      const product = i * j;

      const createCard = (q, a, readQ, readA, readVisual, visType, v1, v2, stableId) => ({
        q, a, readQ, readA, readVisual,
        id: generateId(),
        stableId, // Used for linking custom audio
        visual: { type: visType, v1, v2 }
      });

      if (mode === 'addition') {
        const visualText1 = `${i} apples plus ${j} apples equals ${sum} apples`;
        cards.push(createCard(`${i} + ${j}`, sum, `${i} plus ${j}`, `${sum}. ${i} plus ${j} is ${sum}`, visualText1, 'add', i, j, `add_${i}_${j}`));

        if (i !== j) {
          const visualText2 = `${j} apples plus ${i} apples equals ${sum} apples`;
          cards.push(createCard(`${j} + ${i}`, sum, `${j} plus ${i}`, `${sum}. ${j} plus ${i} is ${sum}`, visualText2, 'add', j, i, `add_${j}_${i}`));
        }
      }
      else if (mode === 'addsub') {
        // Addition part
        cards.push(createCard(`${i} + ${j}`, sum, `${i} plus ${j}`, `${sum}. ${i} plus ${j} is ${sum}`, `${i} apples plus ${j} apples equals ${sum} apples`, 'add', i, j, `add_${i}_${j}`));
        if (i !== j) cards.push(createCard(`${j} + ${i}`, sum, `${j} plus ${i}`, `${sum}. ${j} plus ${i} is ${sum}`, `${j} apples plus ${i} apples equals ${sum} apples`, 'add', j, i, `add_${j}_${i}`));

        // Subtraction
        const visualTextSub1 = `Start with ${sum} apples, take away ${i}`;
        cards.push(createCard(`${sum} - ${i}`, j, `${sum} minus ${i}`, `${j}. ${sum} minus ${i} is ${j}`, visualTextSub1, 'sub', sum, i, `sub_${sum}_${i}`));
        if (i !== j) {
           const visualTextSub2 = `Start with ${sum} apples, take away ${j}`;
           cards.push(createCard(`${sum} - ${j}`, i, `${sum} minus ${j}`, `${i}. ${sum} minus ${j} is ${i}`, visualTextSub2, 'sub', sum, j, `sub_${sum}_${j}`));
        }
      }
      else if (mode === 'mult') {
        const visualTextMult1 = `${i} baskets with ${j} apples in each equals ${product} apples`;
        cards.push(createCard(`${i} × ${j}`, product, `${i} times ${j}`, `${product}. ${i} times ${j} is ${product}`, visualTextMult1, 'mult', i, j, `mult_${i}_${j}`));
        if (i !== j) {
          const visualTextMult2 = `${j} baskets with ${i} apples in each equals ${product} apples`;
          cards.push(createCard(`${j} × ${i}`, product, `${j} times ${i}`, `${product}. ${j} times ${i} is ${product}`, visualTextMult2, 'mult', j, i, `mult_${j}_${i}`));
        }
      }
      else if (mode === 'multdiv') {
        // Mult part
        cards.push(createCard(`${i} × ${j}`, product, `${i} times ${j}`, `${product}. ${i} times ${j} is ${product}`, `${i} baskets with ${j} apples in each equals ${product} apples`, 'mult', i, j, `mult_${i}_${j}`));
        if (i !== j) cards.push(createCard(`${j} × ${i}`, product, `${j} times ${i}`, `${product}. ${j} times ${i} is ${product}`, `${j} baskets with ${i} apples in each equals ${product} apples`, 'mult', j, i, `mult_${j}_${i}`));

        // Division
        const visualTextDiv1 = `${product} apples shared into ${i} baskets means ${j} apples are in each basket. ${product} divided by ${i} equals ${j}`;
        cards.push(createCard(`${product} ÷ ${i}`, j, `${product} divided by ${i}`, `${j}. ${product} divided by ${i} is ${j}`, visualTextDiv1, 'div', product, i, `div_${product}_${i}`));
        if (i !== j) {
           const visualTextDiv2 = `${product} apples shared into ${j} baskets means ${i} apples are in each basket. ${product} divided by ${j} equals ${i}`;
           cards.push(createCard(`${product} ÷ ${j}`, i, `${product} divided by ${j}`, `${i}. ${product} divided by ${j} is ${i}`, visualTextDiv2, 'div', product, j, `div_${product}_${j}`));
        }
      }
    }
  }
  return cards;
};

// --- TEST DECK ---
// A test set is an operation plus a number n (1-20), asked against k = 1 up to the chosen number.
// stableIds match generateDeck's, so a recording made for a fact plays here too.

const makeTestCard = (op, n, k) => {
  const sum = k + n;
  const product = k * n;
  const build = (q, a, readQ, v1, readVisual) => ({
    q, a, readQ, readA: `${a}. ${readQ} is ${a}`, readVisual,
    id: generateId(),
    stableId: `${op}_${v1}_${n}`,
    visual: { type: op, v1, v2: n },
  });
  switch (op) {
    case 'add': return build(`${k} + ${n}`, sum, `${k} plus ${n}`, k,
      `${pluralize(k, 'apple')} plus ${pluralize(n, 'apple')} equals ${pluralize(sum, 'apple')}`);
    case 'sub': return build(`${sum} - ${n}`, k, `${sum} minus ${n}`, sum,
      `Start with ${pluralize(sum, 'apple')}, take away ${n}`);
    case 'mult': return build(`${k} × ${n}`, product, `${k} times ${n}`, k,
      `${pluralize(k, 'basket')} with ${pluralize(n, 'apple')} in each equals ${pluralize(product, 'apple')}`);
    case 'div': return build(`${product} ÷ ${n}`, k, `${product} divided by ${n}`, product,
      `${pluralize(product, 'apple')} shared into ${pluralize(n, 'basket')} means ${pluralize(k, 'apple')} ${k === 1 ? 'is' : 'are'} in each basket. ${product} divided by ${n} equals ${k}`);
    default: throw new Error(`Unknown operation: ${op}`);
  }
};

const shuffled = (list) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

// Draws evenly across the chosen sets, then mixes the order. A test longer than the
// sets can fill goes through them again. limit null means every question once.
const generateTestDeck = ({ sets, upTo, limit }) => {
  const numbers = Array.from({ length: upTo }, (_, i) => i + 1);
  const piles = shuffled(sets.map(({ op, n }) => shuffled(numbers).map(k => ({ op, n, k }))));
  const facts = numbers.flatMap((_, i) => piles.map(pile => pile[i]));
  const length = limit ?? facts.length;
  const out = [];
  while (out.length < length) {
    const chunk = shuffled(facts.slice(0, length - out.length));
    if (chunk.length > 1 && chunk[0] === out[out.length - 1]) chunk.push(chunk.shift()); // not the same fact twice in a row
    out.push(...chunk);
  }
  return out.map(({ op, n, k }) => makeTestCard(op, n, k));
};

// --- VISUALIZATION COMPONENT ---
const Visualizer = ({ visual }) => {
  const { type, v1, v2 } = visual;

  const getAppleSizeClass = (count) => {
    if (count > 100) return "text-[5px] md:text-[8px]";
    if (count > 50) return "text-[8px] md:text-[10px]";
    if (count > 25) return "text-[10px] md:text-xs";
    if (count > 12) return "text-sm md:text-lg";
    return "text-lg md:text-3xl";
  };

  const getContainerSizeClass = (count) => {
      if (count > 20) return "gap-0.5 md:gap-1 p-1";
      return "gap-1 md:gap-2 p-2";
  };

  if (type === 'add') {
    const total = v1 + v2;
    const appleClass = getAppleSizeClass(total);
    const containerClass = getContainerSizeClass(total);

    return (
      <div className="flex flex-col items-center gap-2 animate-in fade-in zoom-in duration-300 w-full px-1">
        {/* aria-hidden="true" on visual elements so screen readers don't count apples individually */}
        <div className="flex flex-wrap items-center justify-center gap-1 md:gap-3 w-full" aria-hidden="true">
          <div className={`bg-red-50 rounded-xl border-2 border-red-100 flex flex-wrap justify-center content-center ${containerClass} max-w-[28%] min-w-[40px] aspect-square`}>
            {[...Array(v1)].map((_, i) => <span key={`a-${i}`} className={`${appleClass} leading-none`}>🍎</span>)}
          </div>
          <Plus className="text-slate-400 w-4 h-4 md:w-6 md:h-6 shrink-0" strokeWidth={3} />
          <div className={`bg-red-50 rounded-xl border-2 border-red-100 flex flex-wrap justify-center content-center ${containerClass} max-w-[28%] min-w-[40px] aspect-square`}>
            {[...Array(v2)].map((_, i) => <span key={`b-${i}`} className={`${appleClass} leading-none`}>🍎</span>)}
          </div>
          <Equal className="text-slate-400 w-4 h-4 md:w-6 md:h-6 shrink-0" strokeWidth={3} />
          <div className={`bg-emerald-50 rounded-xl border-2 border-emerald-200 shadow-sm flex flex-wrap justify-center content-center ${containerClass} max-w-[28%] min-w-[40px] aspect-square`}>
             {[...Array(total)].map((_, i) => <span key={`c-${i}`} className={`${appleClass} leading-none`}>🍎</span>)}
          </div>
        </div>
        <div className="text-sm md:text-lg text-slate-500 font-bold text-center mt-1">{pluralize(v1, 'apple')} + {pluralize(v2, 'apple')} = {pluralize(total, 'apple')}</div>
      </div>
    );
  }

  if (type === 'sub') {
    const remaining = v1 - v2;
    const appleClass = getAppleSizeClass(v1);
    const containerClass = getContainerSizeClass(v1);

    return (
      <div className="flex flex-col items-center gap-2 animate-in fade-in zoom-in duration-300 w-full px-1">
        <div className="flex flex-wrap items-center justify-center gap-1 md:gap-3 w-full" aria-hidden="true">
          <div className={`bg-red-50 rounded-xl border-2 border-red-100 flex flex-wrap justify-center content-center ${containerClass} max-w-[40%] min-w-[80px]`}>
            {[...Array(v1)].map((_, i) => (
              <div key={i} className="relative leading-none">
                <span className={`${appleClass} ${i >= remaining ? "opacity-30 grayscale" : ""}`}>🍎</span>
                {i >= remaining && (
                  <span className="absolute inset-0 flex items-center justify-center text-red-600 font-bold opacity-80" style={{ fontSize: '1.2em' }}>✕</span>
                )}
              </div>
            ))}
          </div>
          <Equal className="text-slate-400 w-4 h-4 md:w-6 md:h-6 shrink-0" strokeWidth={3} />
          <div className={`bg-emerald-50 rounded-xl border-2 border-emerald-200 shadow-sm flex flex-wrap justify-center content-center ${containerClass} max-w-[40%] min-w-[80px]`}>
            {[...Array(remaining)].map((_, i) => (
               <span key={`r-${i}`} className={`${appleClass} leading-none`}>🍎</span>
            ))}
          </div>
        </div>
        <div className="text-sm md:text-lg text-slate-500 font-bold text-center mt-1">Start with {pluralize(v1, 'apple')}, take away {v2} = {pluralize(remaining, 'apple')} left</div>
      </div>
    );
  }

  if (type === 'mult') {
    const total = v1 * v2;
    const productAppleClass = getAppleSizeClass(total);
    const productContainerClass = getContainerSizeClass(total);
    const small = v1 > 10 || v2 > 10; // facts past 10 need smaller baskets to fit the card
    const basketScale = small ? "" : v1 > 5 ? "scale-75 -mx-1" : "scale-100";

    return (
      <div className="flex flex-col items-center gap-1 animate-in fade-in zoom-in duration-300 w-full px-1">
        <div className="flex flex-wrap items-center justify-center gap-1 md:gap-2 w-full h-full" aria-hidden="true">
          <div className="flex flex-wrap justify-center gap-1 max-w-[55%] items-center content-center">
             {[...Array(v1)].map((_, i) => (
                <div key={i} className={`flex flex-col items-center ${basketScale}`}>
                   <div className={`bg-amber-100 border-b-2 border-amber-300 rounded-b-lg rounded-t-sm p-1 flex flex-wrap gap-[1px] ${small ? "w-9 md:w-12 min-h-[28px]" : "w-12 md:w-16 min-h-[40px]"} justify-center shadow-sm relative`}>
                     <div className={`absolute -top-2 ${small ? "w-7" : "w-10"} h-4 border-t-2 border-l-2 border-r-2 border-amber-300 rounded-t-full opacity-50`}></div>
                     {[...Array(v2)].map((_, j) => (
                       <span key={j} className={`${small ? "text-[5px] md:text-[7px]" : "text-[8px] md:text-[10px]"} leading-none z-10`}>🍎</span>
                     ))}
                   </div>
                   <span className="text-slate-400 text-[9px] font-bold">{v2}</span>
                </div>
             ))}
          </div>
          <Equal className="text-slate-400 w-4 h-4 md:w-6 md:h-6 shrink-0" strokeWidth={3} />
          <div className={`bg-emerald-50 rounded-xl border-2 border-emerald-200 shadow-sm flex flex-wrap justify-center content-center ${productContainerClass} max-w-[35%] overflow-hidden`}>
             {[...Array(total)].map((_, i) => <span key={`p-${i}`} className={`${productAppleClass} leading-none`}>🍎</span>)}
          </div>
        </div>
        <div className="text-sm md:text-lg text-slate-500 font-bold text-center mt-1">{pluralize(v1, 'basket')} × {pluralize(v2, 'apple')} = {pluralize(total, 'apple')}</div>
      </div>
    );
  }

  if (type === 'div') {
    const baskets = v2;
    const applesPerBasket = v1 / v2;
    const small = baskets > 10 || applesPerBasket > 10;
    const basketScale = small ? "" : baskets > 6 ? "scale-75 -mx-1" : "scale-100";

    return (
      <div className="flex flex-col items-center gap-2 animate-in fade-in zoom-in duration-300">
        <div className="flex flex-wrap justify-center gap-2" aria-hidden="true">
           {[...Array(baskets)].map((_, i) => (
             <div key={i} className={`flex flex-col items-center ${basketScale}`}>
                <div className={`bg-amber-100 border-b-2 border-amber-300 rounded-b-lg rounded-t-sm flex flex-wrap ${small ? "p-1 gap-[1px] w-9 md:w-14 min-h-[28px]" : "p-2 gap-[2px] w-16 md:w-20 min-h-[50px]"} justify-center shadow-sm relative`}>
                  <div className={`absolute ${small ? "-top-2 w-8 h-4" : "-top-3 w-12 h-6"} border-t-2 border-l-2 border-r-2 border-amber-300 rounded-t-full opacity-50`}></div>
                  {[...Array(applesPerBasket)].map((_, j) => (
                    <span key={j} className={`${small ? "text-[5px] md:text-[8px]" : "text-[10px] md:text-xs"} leading-none z-10`}>🍎</span>
                  ))}
                </div>
             </div>
          ))}
        </div>
        <div className="flex flex-col items-center text-center mt-2 px-4">
           <span className="text-sm md:text-lg text-slate-500 font-bold">
             {pluralize(v1, 'apple')} shared into {pluralize(baskets, 'basket')} means <span className="text-emerald-600 font-bold">{pluralize(applesPerBasket, 'apple')}</span> in each.
           </span>
           <span className="text-base md:text-xl text-math-mix-multdiv font-bold mt-1">
             {v1} ÷ {baskets} = {applesPerBasket}
           </span>
        </div>
      </div>
    );
  }

  return null;
};

// --- AUDIO RECORDER COMPONENT ---

const AudioRecorder = ({ cardStableId, type, onSave }) => {
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);

  const startRecording = async (e) => {
    e.stopPropagation();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      chunksRef.current = [];

      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };

      mediaRecorderRef.current.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.readAsDataURL(blob);
        reader.onloadend = () => {
          const base64data = reader.result;
          onSave(cardStableId, type, base64data);
        };
        // Stop all tracks to release mic
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorderRef.current.start();
      setIsRecording(true);
    } catch (err) {
      console.error("Error accessing mic:", err);
    }
  };

  const stopRecording = (e) => {
    e.stopPropagation();
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  return (
    <div className="absolute z-50 flex items-center">
      {!isRecording ? (
        <button
          onClick={startRecording}
          className="p-2 bg-red-100 text-red-600 rounded-full hover:bg-red-200 shadow-md transition-all"
          title="Record Audio"
          aria-label="Start recording audio"
        >
          <Mic size={20} />
        </button>
      ) : (
        <button
          onClick={stopRecording}
          className="p-2 bg-red-600 text-white rounded-full hover:bg-red-700 shadow-md animate-pulse transition-all"
          title="Stop Recording"
          aria-label="Stop recording audio"
        >
          <Square size={20} fill="currentColor" />
        </button>
      )}
    </div>
  );
};

// --- MAIN APP ---

const cardColor = (card) => OPS[card?.visual?.type] || OPS.add;

const NavButton = ({ label, ariaLabel, icon, active, colorClass, onClick }) => (
  <button
    onClick={onClick}
    aria-label={ariaLabel}
    aria-pressed={active}
    className={`
      flex-1 py-3 px-1 md:px-2 rounded-xl transition-all flex flex-col items-center justify-center gap-1 border-b-4
      ${active
        ? `bg-white text-slate-800 shadow-md ${colorClass}`
        : 'bg-ps-border text-ps-neutral hover:brightness-95 border-transparent'}
    `}
  >
    <div className={`p-1 rounded-full ${active ? 'bg-slate-100' : ''}`}>
      {icon}
    </div>
    <span className="text-[10px] md:text-xs font-bold uppercase tracking-wider hidden sm:block">
      {label}
    </span>
  </button>
);

const HeaderButton = ({ label, onClick, pressed, children }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    aria-pressed={pressed}
    title={label}
    className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 flex items-center justify-center rounded-xl bg-ps-border text-ps-text hover:brightness-95"
  >
    {children}
  </button>
);

const FlashcardApp = () => {
  const [activeMode, setActiveMode] = useState('addition');
  const [deck, setDeck] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showVisual, setShowVisual] = useState(false);
  const [viewMode, setViewMode] = useState('card');
  const [user, setUser] = useState(null);
  const cardRef = useRef(null);
  const nextTimer = useRef(null);
  const leavingCard = useRef(false); // Next was pressed and the old card is still fading out
  const acceptFrom = useRef(0); // ignore presses while the card is changing

  // Teacher Mode State
  const [teacherMode, setTeacherMode] = useState(false);
  const [customAudioMap, setCustomAudioMap] = useState({});

  // Test Mode State
  const [testState, setTestState] = useState('setup'); // 'setup', 'running' or 'summary'
  const [testSets, setTestSets] = useState([]); // [{ op, n }]
  const [testUpTo, setTestUpTo] = useState(DEFAULT_UP_TO);
  const [testLength, setTestLength] = useState(TEST_LENGTHS[0]);
  const [testResults, setTestResults] = useState([]);
  const [missedRound, setMissedRound] = useState(false); // this test only repeats missed questions
  const [confirming, setConfirming] = useState(null); // { title, confirmLabel, action }
  const attempt = useRef({}); // how the current card is going: { start, ms, wrong, help }

  // Fact tabs: numbers go from 1 up to this
  const [factsUpTo, setFactsUpTo] = useState(DEFAULT_UP_TO);

  // Initialize Teacher Mode based on URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'teacher') {
      setTeacherMode(true);
    }
  }, []);

  // Firebase Auth & Data Fetching
  useEffect(() => {
    if (!auth) return; // Skip if Firebase not configured
    const initAuth = async () => {
      if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
        try {
          await signInWithCustomToken(auth, __initial_auth_token);
        } catch (e) {
          console.error("Custom token auth failed, falling back to anonymous", e);
          await signInAnonymously(auth);
        }
      } else {
        await signInAnonymously(auth);
      }
    };
    initAuth();
    const unsubscribeAuth = onAuthStateChanged(auth, setUser);
    return () => unsubscribeAuth();
  }, []);

  // Fetch all audio URLs from Firebase Storage
  const fetchAllAudioURLs = async () => {
    if (!user || !storage) {
      console.log("⏭️ Audio fetch skipped - user:", !!user, "storage:", !!storage);
      return;
    }

    try {
      console.log("🔄 Fetching audio URLs from Firebase Storage...");
      const audioFolderRef = storageRef(storage, `artifacts/${appId}/audio`);
      const fileList = await listAll(audioFolderRef);

      console.log(`📦 Found ${fileList.items.length} audio files in Storage`);

      const audioData = {};
      await Promise.all(
        fileList.items.map(async (itemRef) => {
          try {
            const url = await getDownloadURL(itemRef);
            // Extract filename without extension to use as key (e.g., "add_2_3_q.webm" -> "add_2_3_q")
            const fileName = itemRef.name.replace(/\.[^/.]+$/, "");
            audioData[fileName] = url;
            console.log(`✅ Loaded: ${fileName}`);
          } catch (err) {
            console.warn(`⚠️ Failed to get URL for ${itemRef.name}:`, err.message);
          }
        })
      );

      setCustomAudioMap(audioData);
      console.log(`✨ Audio URLs loaded: ${Object.keys(audioData).length} files`);
    } catch (error) {
      console.error("❌ Error fetching audio URLs:", error);
    }
  };

  // Initial load + periodic refresh every 6 hours
  useEffect(() => {
    if (!user || !storage) return;

    console.log("🎵 Initializing audio URL management...");
    fetchAllAudioURLs();

    // Refresh URLs every 6 hours to prevent expiration
    const refreshInterval = setInterval(() => {
      console.log("🔄 Periodic refresh: Updating audio URLs...");
      fetchAllAudioURLs();
    }, 6 * 60 * 60 * 1000); // 6 hours in milliseconds

    return () => clearInterval(refreshInterval);
  }, [user]);

  const { playAudio, enabled: audioEnabled, setEnabled: setAudioEnabled } = useSpeech(customAudioMap, fetchAllAudioURLs);

  const cancelNext = () => {
    clearTimeout(nextTimer.current);
    leavingCard.current = false;
    acceptFrom.current = 0;
  };

  // Deck generation logic based on activeMode
  useEffect(() => {
    if (activeMode === 'test') {
      // If entering test mode, reset to setup unless already running
      if (testState !== 'running') {
        setTestState('setup');
        setDeck([]);
      }
    } else {
      // Standard modes
      const newDeck = generateDeck(activeMode, factsUpTo);
      cancelNext();
      setDeck(newDeck);
      setCurrentIndex(0);
      setIsFlipped(false);
      setShowVisual(false);
      setViewMode('card');
      setTestState('setup'); // Reset test state if leaving test tab
    }
  }, [activeMode]);

  useEffect(() => {
    if (leavingCard.current) return; // don't read the old question again on the way out
    if (viewMode === 'card' && deck.length > 0 && (activeMode !== 'test' || (activeMode === 'test' && testState === 'running'))) {
      const currentStableId = deck[currentIndex]?.stableId;
      const timer = setTimeout(() => {
        if (showVisual) {
          playAudio(deck[currentIndex].readVisual, `${currentStableId}_visual`);
        } else if (!isFlipped) {
          playAudio(deck[currentIndex].readQ, `${currentStableId}_q`);
        } else {
          playAudio(deck[currentIndex].readA, `${currentStableId}_a`);
        }
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [currentIndex, isFlipped, activeMode, showVisual, deck, viewMode, testState]);

  const saveAudio = async (stableId, type, base64Data) => {
    if (!user || !storage) {
      console.warn("⚠️ Cannot save audio - user or storage not initialized");
      return;
    }

    const fileName = `${stableId}_${type}.webm`;
    const fileRef = storageRef(storage, `artifacts/${appId}/audio/${fileName}`);

    try {
      console.log("📤 Uploading audio to Storage:", fileName);

      // Convert base64 to blob
      const response = await fetch(base64Data);
      const blob = await response.blob();

      // Upload to Firebase Storage
      await uploadBytes(fileRef, blob, {
        contentType: 'audio/webm',
        customMetadata: {
          uploadedAt: new Date().toISOString(),
          stableId,
          type
        }
      });

      console.log("✅ Audio uploaded successfully:", fileName);

      // Refresh URLs to include the new file
      await fetchAllAudioURLs();
      console.log("🔄 Audio URLs refreshed after upload");
    } catch (e) {
      console.error("❌ Error saving audio to Storage:", e);
    }
  };

  const startTest = (cards, isMissedRound = false) => {
    cancelNext();
    acceptFrom.current = 0;
    setDeck(cards);
    setTestResults([]);
    setMissedRound(isMissedRound);
    setTestState('running');
    setViewMode('card');
    setCurrentIndex(0);
    setIsFlipped(false);
    setShowVisual(false);
  };
  const startChosenTest = () => startTest(generateTestDeck({ sets: testSets, upTo: testUpTo, limit: testLength }));
  const withNewIds = (cards) => cards.map(card => ({ ...card, id: generateId() }));

  const changeFactsUpTo = (max) => {
    cancelNext();
    setFactsUpTo(max);
    setDeck(generateDeck(activeMode, max));
    setCurrentIndex(0);
    setIsFlipped(false);
    setShowVisual(false);
  };

  const currentCard = deck[currentIndex] || { q: '', a: '' };
  const progress = deck.length > 0 ? ((currentIndex + 1) / deck.length) * 100 : 0;

  const inTest = activeMode === 'test';
  const inTestSetup = inTest && testState === 'setup';
  const inSummary = inTest && testState === 'summary';
  const testRunning = inTest && testState === 'running';
  const onCards = !inTest || testRunning;
  const onLastQuestion = testRunning && currentIndex === deck.length - 1;
  const canGoNext = isFlipped || showVisual;

  useEffect(() => {
    attempt.current = { start: performance.now(), ms: null, wrong: null, help: null };
  }, [currentCard.id]);
  // The test clock stops once the answer is on the screen
  const stopClock = () => { attempt.current.ms ??= performance.now() - attempt.current.start; };

  const typed = useTypedAnswer({
    cardId: currentCard.id,
    answer: currentCard.a,
    locked: canGoNext,
    onSubmit: (value, correct) => {
      stopClock();
      if (!correct) attempt.current.wrong = value;
      acceptFrom.current = performance.now() + 600; // Next replaces Submit, so a double tap must not skip the answer
      setIsFlipped(true); // the audio effect above then plays the answer
    },
  });

  const changing = () => performance.now() < acceptFrom.current;

  const reveal = () => {
    if (changing() || teacherMode || canGoNext) return;
    typed.reset();
    stopClock();
    attempt.current.help ??= 'tap';
    setIsFlipped(true);
  };

  const pressKey = (key) => {
    if (changing()) return;
    // A button clicked earlier (Restart, Visualize) keeps the focus, and Enter would press it again instead of submitting
    const focused = document.activeElement;
    if (focused?.matches('button:not(.ff-key)')) focused.blur();
    typed.press(key);
  };

  const submitAnswer = () => {
    if (!changing()) typed.submit();
  };

  const toggleVisual = () => {
    if (changing()) return;
    if (!canGoNext) { // the picture gives the answer away
      stopClock();
      attempt.current.help ??= 'picture';
    }
    setShowVisual(v => !v);
  };

  const handleNext = () => {
    if (changing()) return;
    // Longer before the results, so a repeated tap can't close them
    acceptFrom.current = performance.now() + (onLastQuestion ? 1100 : 550);
    setIsFlipped(false);
    setShowVisual(false);
    if (testRunning) {
      stopClock();
      const { ms, wrong, help } = attempt.current;
      setTestResults(results => [...results, { card: currentCard, ms, wrong, help }]);
    }
    leavingCard.current = true;
    nextTimer.current = setTimeout(() => {
      leavingCard.current = false;
      if (onLastQuestion) { setTestState('summary'); return; }
      setCurrentIndex(i => (i + 1) % deck.length);
    }, 300);
  };

  // Restart, or jump to a fact picked from the grid
  const goToCard = (idx) => {
    cancelNext();
    typed.reset();
    setCurrentIndex(idx);
    setIsFlipped(false);
    setShowVisual(false);
    setViewMode('card');
  };

  // Leaving a test part way asks first, so a stray tap can't lose it
  const leaveTest = (title, confirmLabel, action) => {
    if (testRunning && (currentIndex > 0 || canGoNext)) setConfirming({ title, confirmLabel, action });
    else action();
  };
  const backToSets = () => { cancelNext(); setTestState('setup'); };
  const chooseTab = (mode, label) => {
    if (mode === activeMode) {
      if (testRunning) leaveTest('Stop this test?', 'Stop and go to the sets', backToSets);
      return;
    }
    leaveTest('Stop this test?', `Stop and go to ${label}`, () => { backToSets(); setActiveMode(mode); });
  };
  const restart = () => {
    if (testRunning) leaveTest('Start this test over?', 'Start over', () => startTest(withNewIds(deck), missedRound));
    else goToCard(0);
  };
  const fromSummary = (action) => (...args) => { if (!changing()) action(...args); };

  // Computer keyboards: digits type; Enter submits (or reveals, if nothing is typed), then moves on
  const keypadShowing = viewMode === 'card' && deck.length > 0 && !teacherMode && onCards;
  useEffect(() => {
    if (!keypadShowing || confirming) return;
    const onKeyDown = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) pressKey(e.key);
      else if (e.key === 'Backspace') pressKey('backspace');
      else if (e.key === 'Enter' && !e.target.closest('button')) {
        e.preventDefault();
        if (canGoNext) handleNext(); else if (typed.entry) submitAnswer(); else reveal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Check if current card has ANY custom audio associated with it
  const hasCustomAudio = currentCard && (
      customAudioMap[`${currentCard.stableId}_q`] ||
      customAudioMap[`${currentCard.stableId}_a`] ||
      customAudioMap[`${currentCard.stableId}_visual`]
  );

  return (
    <div className="ff-page font-sans">
      <header className="ff-header">
        <div className="ff-column flex items-center gap-3">
          <img src={logo} alt="" className="ff-logo" />
          <h1 className="flex-1 min-w-0 truncate text-[18px] sm:text-[24px] leading-tight font-bold text-white">Fact Families</h1>
          <div className="flex gap-2 sm:gap-3">
            {onCards && (
              <>
                {inTest ? (
                  <HeaderButton label="All sets" onClick={() => leaveTest('Stop this test?', 'Stop and go to the sets', backToSets)}>
                    <LayoutGrid size={24} aria-hidden="true" />
                  </HeaderButton>
                ) : (
                  <HeaderButton
                    label={viewMode === 'card' ? 'See all facts' : 'Back to flashcards'}
                    onClick={() => setViewMode(prev => prev === 'card' ? 'sheet' : 'card')}
                  >
                    {viewMode === 'card' ? <LayoutGrid size={24} aria-hidden="true" /> : <CreditCard size={24} aria-hidden="true" />}
                  </HeaderButton>
                )}
                <HeaderButton label={inTest ? 'Restart test' : 'Restart set'} onClick={restart}>
                  <RefreshCw size={24} aria-hidden="true" />
                </HeaderButton>
              </>
            )}
            <HeaderButton label="Sound" pressed={audioEnabled} onClick={() => setAudioEnabled(!audioEnabled)}>
              {audioEnabled ? <Volume2 size={24} aria-hidden="true" /> : <VolumeX size={24} aria-hidden="true" />}
            </HeaderButton>
          </div>
        </div>
      </header>

      {/* Hidden on the results, so a stray tap can't close them */}
      {!inSummary && <nav className="flex-none bg-white shadow-sm" aria-label="Math Mode Selection">
        <div className="ff-column ff-tabs py-2">
          <div className="flex gap-2 w-full">
            <NavButton
              label="Add"
              ariaLabel="Addition"
              icon={<Plus size={24} strokeWidth={3} className="md:w-7 md:h-7" aria-hidden="true" />}
              active={activeMode === 'addition'}
              colorClass="border-math-add"
              onClick={() => chooseTab('addition', 'Addition')}
            />
            <NavButton
              label="Mix"
              ariaLabel="Add and subtract"
              icon={
                <div className="flex items-center gap-1" aria-hidden="true">
                  <Plus size={18} strokeWidth={3} />
                  <span className="text-slate-300 text-lg">|</span>
                  <Minus size={18} strokeWidth={3} />
                </div>
              }
              active={activeMode === 'addsub'}
              colorClass="border-math-mix-addsub"
              onClick={() => chooseTab('addsub', 'Add and subtract')}
            />
            <NavButton
              label="Mult"
              ariaLabel="Multiplication"
              icon={<X size={24} strokeWidth={3} className="md:w-7 md:h-7" aria-hidden="true" />}
              active={activeMode === 'mult'}
              colorClass="border-math-mult"
              onClick={() => chooseTab('mult', 'Multiplication')}
            />
            <NavButton
              label="Mix"
              ariaLabel="Multiply and divide"
              icon={
                <div className="flex items-center gap-1" aria-hidden="true">
                  <X size={18} strokeWidth={3} />
                  <span className="text-slate-300 text-lg">|</span>
                  <DivideIcon size={18} />
                </div>
              }
              active={activeMode === 'multdiv'}
              colorClass="border-math-mix-multdiv"
              onClick={() => chooseTab('multdiv', 'Multiply and divide')}
            />
            <NavButton
              label="Test"
              ariaLabel="Test"
              icon={<Shuffle size={24} strokeWidth={3} className="md:w-7 md:h-7" aria-hidden="true" />}
              active={activeMode === 'test'}
              colorClass="border-math-test"
              onClick={() => chooseTab('test', 'Test')}
            />
          </div>
        </div>
      </nav>}

      {onCards && (
        <div className="ff-progress">
          <div className="h-full bg-ps-teal transition-all duration-300" style={{ width: `${progress}%` }}></div>
        </div>
      )}

      <main className={`ff-main ff-column ${keypadShowing ? '' : 'ff-full'} ${inTestSetup ? 'ff-setup' : ''}`}>
        {inTestSetup ? (
          <TestSetup picked={testSets} onPick={setTestSets} upTo={testUpTo} onUpTo={setTestUpTo}
            length={testLength} onLength={setTestLength} onStart={startChosenTest} />
        ) : inSummary ? (
          <TestSummary results={testResults} sets={testSets} upTo={testUpTo} missedRound={missedRound}
            onRetryMissed={fromSummary(cards => startTest(shuffled(withNewIds(cards)), true))}
            onRetry={fromSummary(startChosenTest)} onDone={fromSummary(backToSets)} />
        ) : viewMode === 'sheet' ? (
          <div className="ff-left">
            <ChoicePills label="Numbers" options={UP_TO} value={factsUpTo} onChange={changeFactsUpTo} face={(max) => `1–${max}`} />
            <div className="text-ps-neutral font-bold">Select a fact</div>
            <div className="ff-scroll content-start grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {deck.map((card, idx) => (
                <button
                  key={card.id}
                  onClick={() => goToCard(idx)}
                  className={`
                    p-4 rounded-xl font-bold text-lg shadow-sm border-2 transition-all
                    ${currentIndex === idx
                      ? 'bg-blue-light border-ps-blue text-ps-blue ring-2 ring-blue-light'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-ps-blue hover:shadow-md'}
                  `}
                  aria-label={`Select math fact ${card.q}`}
                >
                  {card.q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div className="ff-left">
              <div className="flex items-center justify-between gap-3 text-ps-neutral font-bold">
                <span className="ff-count">Card {currentIndex + 1} of {deck.length}</span>
                {!inTest && (
                  <button type="button" onClick={() => setViewMode('sheet')} aria-label={`Numbers 1 to ${factsUpTo}. Change`}
                    className="ff-range min-h-[44px] -my-[10px] px-2 -mr-2 text-ps-blue underline">
                    Numbers 1–{factsUpTo}
                  </button>
                )}
              </div>

              <KidButton
                as="div"
                on="up"
                ref={cardRef}
                role="button"
                tabIndex={0}
                onPress={reveal}
                onKeyDown={(e) => {
                  if (e.key === ' ' && e.target === e.currentTarget) { e.preventDefault(); reveal(); }
                }}
                aria-label={`Math problem: ${currentCard.q}. ${isFlipped ? `Answer is ${currentCard.a}` : 'Type the answer or tap to reveal it'}`}
                style={{ touchAction: 'pan-y' }}
                className={`
                  ff-card relative w-full bg-white rounded-3xl shadow-xl overflow-hidden border-b-8 cursor-pointer
                  ${cardColor(currentCard).border}
                  ${teacherMode && hasCustomAudio ? 'ring-4 ring-orange-400 ring-offset-2' : ''}
                `}
              >
                {teacherMode && hasCustomAudio && (
                  <div className="absolute top-0 left-0 bg-orange-400 text-white text-[10px] font-bold px-2 py-1 rounded-br-lg z-30">
                    CUSTOM AUDIO
                  </div>
                )}

                {showVisual ? (
                  <>
                    {teacherMode && (
                      <div className="absolute top-8 left-4 z-50">
                        <AudioRecorder cardStableId={currentCard.stableId} type="visual" onSave={saveAudio} />
                        <span className="ml-10 text-xs text-red-500 font-bold bg-white px-1 rounded">REC VISUAL</span>
                      </div>
                    )}
                    <div className="w-full max-h-full overflow-y-auto py-3">
                      <Visualizer visual={currentCard.visual} />
                    </div>
                  </>
                ) : (
                  <>
                    {/* Teacher recorder: the question, or the answer once flipped */}
                    {teacherMode && (
                      <div className="absolute top-4 inset-x-0 flex justify-center z-40">
                        <div className="flex items-center gap-2 bg-white p-2 rounded-lg shadow-sm border border-slate-200">
                          <span className="text-xs font-bold text-slate-500">{isFlipped ? 'A:' : 'Q:'}</span>
                          <div className="relative w-8 h-8">
                            <AudioRecorder key={isFlipped ? 'a' : 'q'} cardStableId={currentCard.stableId} type={isFlipped ? 'a' : 'q'} onSave={saveAudio} />
                          </div>
                        </div>
                      </div>
                    )}

                    <div className={`ff-equation ${cardColor(currentCard).text}`}>
                      <span>{currentCard.q} <span className="text-ps-neutral">=</span></span>
                      <AnswerBoxes answer={currentCard.a} entry={typed.entry} status={typed.status} revealed={isFlipped} />
                    </div>

                    {!isFlipped && !teacherMode && (
                      <div className="absolute bottom-2 md:bottom-4 inset-x-0 text-center text-ps-neutral text-sm md:text-lg font-medium" aria-hidden="true">
                        Type the answer or tap the card
                      </div>
                    )}
                    {teacherMode && (
                      <div className="absolute bottom-4 inset-x-0 text-center text-accent-semi-dark text-sm font-bold">
                        {isFlipped ? "Flip back to record question" : "Flip to record answer"}
                        <button className="ml-4 underline" onClick={() => setIsFlipped(!isFlipped)}>
                          Flip Card
                        </button>
                      </div>
                    )}
                  </>
                )}
              </KidButton>

              <div className="sr-only" role="status">
                {typed.status === 'wrong' ? `You typed ${typed.entry}. ${currentCard.q} = ${currentCard.a}` : isFlipped ? `${currentCard.q} = ${currentCard.a}` : ''}
              </div>

              <div className="min-h-[3.75rem] flex justify-between items-center gap-3">
                <KidButton
                  on="up"
                  onPress={toggleVisual}
                  className={`
                    flex items-center gap-2 px-3 md:px-6 py-3 rounded-xl font-bold transition-all shadow-md flex-1 md:flex-none justify-center
                    ${showVisual
                      ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
                      : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'}
                  `}
                  aria-label={showVisual ? "Show numbers only" : "Visualize math with pictures"}
                >
                  {showVisual ? (
                    <><Calculator size={24} aria-hidden="true" /> <span>Numbers</span></>
                  ) : (
                    <><ColoredChartIcon size={24} /> <span>Visualize</span></>
                  )}
                </KidButton>

                {/* One button that changes from Submit to Next, so it never moves */}
                <div className="flex-1 flex justify-end">
                  {(canGoNext || !teacherMode) && (
                    <KidButton
                      on="up"
                      onPress={canGoNext ? handleNext : submitAnswer}
                      disabled={!canGoNext && !typed.entry}
                      className={`flex items-center gap-2 text-white px-4 md:px-8 py-3 rounded-xl text-[20px] font-bold shadow-lg hover:brightness-95 transition-all w-full md:w-auto md:min-w-[160px] justify-center
                        aria-disabled:bg-ps-border aria-disabled:text-ps-neutral aria-disabled:shadow-none ${canGoNext ? 'bg-ps-teal' : 'bg-ps-orange'}`}
                      aria-label={!canGoNext ? 'Submit' : onLastQuestion ? 'Finish test' : 'Next Card'}
                    >
                      {!canGoNext ? 'Submit' : <>{onLastQuestion ? 'Finish' : 'Next'} <ArrowRight size={24} aria-hidden="true" /></>}
                    </KidButton>
                  )}
                </div>
              </div>
            </div>

            {keypadShowing && (
              <div className="ff-dock"><Keypad onKey={pressKey} disabled={canGoNext} /></div>
            )}
          </>
        )}
      </main>

      {confirming && (
        <ConfirmDialog title={confirming.title} confirmLabel={confirming.confirmLabel}
          onConfirm={() => { setConfirming(null); confirming.action(); }} onCancel={() => setConfirming(null)} />
      )}
    </div>
  );
};

export default FlashcardApp;
