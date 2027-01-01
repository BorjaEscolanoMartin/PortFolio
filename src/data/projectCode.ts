/** The code text of each of the demo's projects, by the file name of its capture (the spec's appendix). */
export const TEXTS: Record<string, string> = {
  // TuyTu Tech
  Tuytu: `const tuytu = { web: 'React 19 + TypeScript', servidor: 'Cloudflare Workers', rol: 'full-stack' };
export default { fetch: (req, env) => (esApi(req) ? api(req, env) : env.ASSETS.fetch(req)) };
const contacto = z.object({ email: z.string().email(), mensaje: z.string().min(10) });
if (!(await turnstile.verificar(token))) return rechazar(403); // antibot
await supabase.from('mensajes').insert(contacto.parse(datos)); // validado con Zod
test('la CSP no se relaja', () => expect(cabeceras.csp).toBe(CSP_ESTRICTA));`,
  // DataInsight AI
  'DataInsightAI-v2': `@app.post("/api/analisis")  async def analizar(csv: UploadFile) -> Informe:
perfil = df.describe(include="all");  graficos = elegir_graficos(perfil, df.dtypes)
hallazgos = await claude.redactar(perfil, verificar_cifras=True)  # contra los datos
prevision = holt_winters(serie, estacionalidad="auto", intervalo=0.95)
wape = backtest(prevision);  modelo = None if fechas else RandomForestRegressor()
tarea = celery.send_task("informe.generar", args=[job_id])`,
  // Chatbot RAG
  RagChatbot: `docs = trocear(PyPDFLoader(pdf).load())  # preguntas sobre tus PDF
indice = Chroma.from_documents(docs, embeddings)
buscador = indice.as_retriever(search_type="mmr")
llm = Gemini() if modo == "api" else Ollama()  # nube o local
respuesta = cadena.invoke({"pregunta": pregunta, "historial": memoria})
st.chat_message("assistant").write(respuesta)`,
  // Pets
  Pets: `Route::middleware('auth')->apiResource('reservas', ReservaController::class);
$cuidadores = Cuidador::cerca($ciudad)->conServicio($servicio)->disponible($fechas)->get();
broadcast(new MensajeEnviado($chat, $mensaje))->toOthers();  // tiempo real
<Mapa cuidadores={resultados} alElegir={(c) => reservar(c.id, fechas)} />
$usuario->notify(new ReservaConfirmada($reserva));`,
  // Cuadros de mando
  PowerBI: `Utilidad = SUM(Ventas[Importe]) - SUM(Ventas[Coste])
Margen = DIVIDE([Utilidad], SUM(Ventas[Importe]))
SELECT pais, SUM(importe) AS ventas FROM ventas GROUP BY pais ORDER BY ventas DESC;
let limpio = Table.TransformColumnTypes(origen, {{"Fecha", type date}}) in limpio
Utilidad por continente = CALCULATE([Utilidad], ALLEXCEPT(Paises, Paises[Continente]))`,
  // Laboratorio: YOLO
  Yolo: `tarea = st.selectbox("Tarea", list(PESOS))
modelo = YOLO(PESOS[tarea])  # general, o el mío para fuego
for r in modelo.predict(video, stream=True):
    cv2.imshow("detección", r.plot())  # en tiempo real`,
  // Laboratorio: Email Automation
  EmailAutomationMatricula: `correo = imap.leer(buzon, asunto="Matrícula")
imagen = fitz.open(correo.pdf).extract_image(xref)
matricula = pyzbar.decode(imagen)[0].data  # código QR
excel.anotar(matricula);  smtp.responder(correo, "recibida")`,
  // Laboratorio: Domótica con LLM
  PlataformaDomotica: `orden = "apaga las luces del aula 2"
accion = ollama.chat(orden, tools=[encender, apagar])
openhab.enviar(accion.dispositivo, accion.estado)
for evento in sse.escuchar(openhab.eventos): reaccionar(evento)`,
  // Laboratorio: Iris ML
  IrisMlPrediction: `medidas = escalador.transform([[sepalo_l, sepalo_a, petalo_l, petalo_a]])
especie = ESPECIES[modelo.predict(medidas).argmax()]
red = Sequential([Dense(ocultas, "relu"), Dense(3, "softmax")])
gr.Interface(predecir, entradas, "label").launch()`,
};
