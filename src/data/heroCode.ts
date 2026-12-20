/**
 * Code text for the hero's code trail, in the style of the code-trail demo's text: who Borja is
 * (role, focus, stack by area, training, projects with TuyTu first), checked against the
 * Portfolio's data. Every line is at least HERO_CODE_MIN_LINE characters long and not much longer:
 * lines never wrap (S-code-trail), so a shorter line would leave the rest of its row empty and a
 * much longer one would mostly be cut by the figure's edge. The figure is at most 80rem tall,
 * about 655 px wide, which at 11 px characters is about 99 columns. See NOTES.md.
 */
export const HERO_CODE_MIN_LINE = 100;

export const HERO_CODE = `const borja = { nombre: 'Borja Escolano Martín', alias: 'BEM_DEV', rol: 'full-stack', disponible: true };
const enfoque = { foco: ['datos', 'IA aplicada'], tests: 'primero', cambios: 'pequeños y revisados' };
const frontend = ['React', 'TypeScript', 'JavaScript', 'Next.js', 'Tailwind CSS', 'Vite', 'HTML5', 'CSS3'];
const backend = ['Node.js', 'FastAPI', 'Laravel', 'PHP', 'API REST', 'PostgreSQL', 'MySQL', 'Supabase'];
const datosBi = ['Python', 'pandas', 'NumPy', 'Matplotlib', 'Power BI', 'Tableau', 'KNIME', 'Spark'];
const iaMl = ['scikit-learn', 'TensorFlow', 'Keras', 'YOLO', 'OpenCV', 'LangChain', 'Hugging Face'];
const devops = ['Git', 'GitHub Actions', 'Docker', 'AWS', 'Vercel', 'Cloudflare Workers', 'Railway'];
const formacion = ['Máster de FP en IA y Big Data (2025-2026)', 'Técnico Superior en DAW (2023-2025)'];
const cursos = ['Desarrollo con IA de 0 a producción (2026)', 'MATLAB Onramp (2026)']; // completados
const tuytu = { rol: 'full-stack', tipo: 'colaboración', desde: 2026, que: 'protección frente a deepfakes' };
const tuytuCore = { equipo: 'Core', tarea: 'algoritmo de protección preventiva', con: 'perturbaciones adversariales' };
const tuytuWeb = { front: ['React', 'TypeScript'], back: ['Cloudflare Workers', 'Supabase', 'FastAPI'] };
const dataInsight = { stack: ['Next.js', 'FastAPI', 'Celery', 'Claude API'], que: 'de un CSV a un informe' };
const pets = { stack: ['Laravel', 'React', 'Docker', 'AWS'], que: 'reservas, chat en tiempo real y mapas' };
const cuadrosBi = { stack: ['Power BI', 'DAX', 'Power Query', 'Tableau'], que: 'ventas y rentabilidad' };
const chatbotRag = { stack: ['LangChain', 'Chroma', 'Streamlit', 'Ollama'], que: 'preguntas sobre PDFs' };
const yolo = { stack: ['Ultralytics YOLO', 'OpenCV', 'PyTorch'], que: 'detección de objetos en tiempo real' };
const matricula = { stack: ['Robot Framework', 'Selenium', 'pyzbar'], que: 'matrículas por correo con QR' };
const domotica = { stack: ['Ollama', 'OpenHAB', 'function calling'], que: 'domótica en lenguaje natural' };
const iris = { stack: ['TensorFlow', 'Keras', 'Gradio', 'Streamlit'], que: 'clasificador con red neuronal' };
const proyectos = { tuytu, dataInsight, pets, cuadrosBi, chatbotRag, yolo, matricula, domotica, iris };
const enlaces = { github: 'BorjaEscolanoMartin', huggingFace: 'BemDev', tuytu: 'tuytu.tech' }; // demos online
export async function construir(idea) { const api = await fastapi.ruta(idea); return react.render(api); }
export async function desplegar(app) { await tests.ejecutar({ ci: true }); return docker.publicar(app); }
export function analizar(csv) { return sklearn.modelo(pandas.limpiar(csv)).explicar({ graficos: true }); }
export const proyectosCon = (tec) => Object.keys(proyectos).filter((p) => proyectos[p].stack?.includes(tec));
SELECT proyecto, stack, impacto FROM trabajo WHERE estado = 'en producción' ORDER BY impacto DESC LIMIT 9;`;
