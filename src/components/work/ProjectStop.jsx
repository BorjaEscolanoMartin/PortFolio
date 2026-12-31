// src/components/work/ProjectStop.jsx
// A stop of the chapter: its text and its window. Markup of lab-efectos' scroll-tour demo (1c3fbdb),
// with the texts of src/data/work.ts.
import { projects } from '../../data/projects';
import { captureSizes, shortNames } from '../../data/work';
import { localize } from '../../i18n/localize';
import { useLanguage } from '../../i18n/useLanguage';

const projectBySlug = new Map(projects.map((project) => [project.slug, project]));
/** The name of its capture, which is the one of its code in src/data/projectCode.ts. */
const codeOf = (slug) => projectBySlug.get(slug).image.match(/([^/]+)\.webp$/)[1];
const caseHref = (slug) => `#/proyectos/${slug}`;

function PanelButtons({ slug, name }) {
  const { work } = useLanguage().t;
  const { demoUrl, githubUrl } = projectBySlug.get(slug);
  const apart = { target: '_blank', rel: 'noopener noreferrer' };
  const links = [
    { text: work.viewCase, href: caseHref(slug) },
    { text: work.demo, href: demoUrl, ...apart },
    { text: work.code, href: githubUrl, ...apart },
  ].filter(({ href }) => href);

  return (
    <p className="panel-buttons">
      {links.map(({ text, ...link }) => (
        <a key={text} {...link}>
          {text}
          <span className="sr-only">{` ${work.of} ${name}`}</span>
        </a>
      ))}
    </p>
  );
}

export default function ProjectStop({ stop }) {
  const { lang, t } = useLanguage();
  const name = localize(stop.name, lang);
  const headingId = `work-stop-${stop.id}`;
  const isLab = stop.projects.length > 1;

  return (
    <article className="stop" data-stop={stop.id} data-tour-stop aria-labelledby={headingId}>
      <div className="panel" data-tour-panel>
        <p className="panel-number">{stop.number}</p>
        <h3 id={headingId}>
          {/* The effect of the title adds its layers beside this one. */}
          <span key={lang}>{name}</span>
        </h3>
        <p className="panel-line">{stop.line[lang]}</p>
        <ul className="panel-points">
          {stop.points.map(({ slug, name: pointName, text }) => (
            <li key={text.es}>
              {slug && (
                <>
                  <a href={caseHref(slug)}>{localize(pointName, lang)}</a>
                  {': '}
                </>
              )}
              {text[lang]}
            </li>
          ))}
        </ul>
        <p className="panel-techs">{stop.highlights.join(' · ')}</p>
        {!isLab && <PanelButtons slug={stop.id} name={name} />}
      </div>
      <div className="place">
        <div className="big" data-window>
          <p className="big-bar">
            <span className="window-dots"></span>
            <span className="window-address">{stop.address}</span>
          </p>
          <div className="big-shots">
            {stop.projects.map((slug) => (
              <div key={slug} className="big-shot" data-shot-of={slug} data-code={codeOf(slug)}>
                <div data-compile-shot>
                  <img
                    src={projectBySlug.get(slug).image}
                    alt={`${t.projects.screenshotAlt} ${localize(shortNames[slug], lang)}`}
                    {...captureSizes[slug]}
                    loading="lazy"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </article>
  );
}
