export const MODELS = [
  {
    id: 'qwen3-4b', name: 'Guardián', subtitle: 'Qwen3 · 4B Instruct', bytes: 2497280736, parallelRanges: 2,
    description: 'Modelo único para chat y llamada. Necesita memoria disponible; la velocidad depende del dispositivo.',
    url: 'https://huggingface.co/bartowski/Qwen_Qwen3-4B-Instruct-2507-GGUF/resolve/ae44f08e1392f39c0e474af10c3ff8355c8b6688/Qwen_Qwen3-4B-Instruct-2507-Q4_K_M.gguf',
    resumeResolver: 'https://rough-resonance-17b6.yilberel.workers.dev/v1/model-resume',
    sha256: '2fde00ce69dd4899c70d020845e2638353015bba0fdf161b3eb965f2bca4464e',
  },
];
export const MODULES = [
  { id: 'survival', name: 'Supervivencia', icon: 'Tent', description: 'Agua, refugio y preparación.' },
  { id: 'health', name: 'Salud', icon: 'HeartPulse', description: 'Primeros auxilios y cuidados.' },
  { id: 'mechanics', name: 'Mecánica', icon: 'Wrench', description: 'Vehículos y mantenimiento.' },
  { id: 'education', name: 'Educación', icon: 'GraduationCap', description: 'Estudio, ciencias e idiomas.' },
  { id: 'business', name: 'Negocios', icon: 'BriefcaseBusiness', description: 'Organización y emprendimiento.' },
  { id: 'electronics', name: 'Electrónica', icon: 'Cpu', description: 'Circuitos y diagnóstico.' },
  { id: 'colombia_tramites', name: 'Trámites en Colombia', icon: 'Files', description: 'Referencias locales; verifica su vigencia.' },
];
export const VOICE_REVISION = '5332fcc35e32a33b86612b9a57a89be7906102b1';
export const formatBytes = n => n === 0 ? '0 B' : n >= 1e9 ? `${(n / 1e9).toFixed(2)} GB` : n >= 1e6 ? `${Math.round(n / 1e6)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`;
