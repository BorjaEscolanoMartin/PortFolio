// src/pages/Home.jsx
import Hero from "../components/Hero";
import WorkChapter from "../components/work/WorkChapter";
import About from "../components/About";
import Skills from "../components/Skills";
import Experience from "../components/Experience";
import Projects from "../components/Projects";
import Contact from "../components/Contact";

export default function Home() {
  return (
    <>
      {/* Full width; the hero paints its own background (plan C4). */}
      <section id="inicio">
        <Hero />
      </section>

      {/* Full width too. Its heading is inside (WorkChapter.jsx). */}
      <section id="proyectos" aria-labelledby="work-heading">
        <WorkChapter />
      </section>

      {/* The other sections keep the 1280 px container until their own redesign. */}
      <div className="max-w-7xl mx-auto">

      {/* Línea separadora con gradiente mejorada */}
      <div className="px-6">
        <div className="max-w-7xl mx-auto">
          <div 
            className="h-1 w-full relative"
            style={{
              background: 'linear-gradient(to right, transparent 0%, rgba(163, 230, 53, 0.3) 20%, #a3e635 35%, #a3e635 65%, rgba(163, 230, 53, 0.3) 80%, transparent 100%)'
            }}
          >
            {/* Línea central más brillante */}
            <div 
              className="absolute left-0 right-0 h-0.5 top-1/2 transform -translate-y-1/2"
              style={{
                background: 'linear-gradient(to right, transparent 0%, rgba(163, 230, 53, 0.8) 25%, #a3e635 40%, #a3e635 60%, rgba(163, 230, 53, 0.8) 75%, transparent 100%)'
              }}
            ></div>
          </div>
        </div>
      </div>

      {/* Contenedor con fondo unificado para About y Projects */}
      <div 
        className="relative"
        style={{
          // SVG vectorial en mosaico vertical: nítido a cualquier alto y densidad
          // de pantalla. Ancho mínimo de 1100px para que en móvil no se comprima.
          // Se regenera con scripts/generar-fondo-ondas.py
          backgroundImage: `url("${import.meta.env.BASE_URL}fondo-ondas.svg")`,
          backgroundSize: 'max(100%, 1100px) auto',
          backgroundPosition: 'center top',
          backgroundRepeat: 'repeat-y'
        }}
      >
        {/* Degradado de transición desde arriba */}
        <div 
          className="absolute top-0 left-0 right-0 h-20 pointer-events-none"
          style={{
            background: 'linear-gradient(to bottom, rgba(0,0,0,0.8) 0%, transparent 100%)'
          }}
        ></div>
          
        <section id="sobre-mi">
          <About />
        </section>

        <section id="competencias">
          <Skills />
        </section>

        <section id="experiencia">
          <Experience />
        </section>

        {/* The cards stay until the work chapter opens the cases; the anchor is the chapter's. */}
        <Projects />
        
        <section id="contacto">
          <Contact />
        </section>
      </div>
      </div>
    </>
  );
}