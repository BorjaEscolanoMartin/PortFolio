// src/components/work/ProjectStop.jsx
// A stop of the chapter: its text, its window and its log. The data-* attributes are where the effects
// hook on, as in lab-efectos' scroll-tour demo (1c3fbdb); the texts come from src/data/work.ts.
import { Fragment } from 'react';
import { projects } from '../../data/projects';
import { captureSizes, shortNames, stackOf } from '../../data/work';
import { localize } from '../../i18n/localize';
import { useLanguage } from '../../i18n/useLanguage';
import { builtText } from './buildLog';
import { hrefOf } from './stopLinks';

const projectBySlug = new Map(projects.map((project) => [project.slug, project]));
/** The name of its capture, which is the one of its code in src/data/projectCode.ts. */
const codeOf = (slug) => projectBySlug.get(slug).image.match(/([^/]+)\.webp$/)[1];

/** What a project has to see, the first one as its main button, and its note. */
function PanelButtons({ slug, name }) {
  const { lang, t } = useLanguage();
  const { demoUrl, githubUrl, reportUrl, note } = projectBySlug.get(slug);
  const links = [
    { text: t.work.demo, href: demoUrl },
    { text: t.work.code, href: githubUrl },
    { text: t.projects.report, href: reportUrl },
  ].filter(({ href }) => href);

  return (
    <>
      <p className="panel-buttons">
        {links.map(({ text, href }) => (
          <a key={href} href={href} target="_blank" rel="noopener noreferrer">
            {text}
            <span className="sr-only">{` ${t.work.of} ${name}`}</span>
          </a>
        ))}
      </p>
      {note && <p className="panel-note">{localize(note, lang)}</p>}
    </>
  );
}

/** A capture of the lab, which opens its case; its name is the one of its point in the text. */
function CaseLink({ slug, name, children }) {
  return (
    <a className="shot-link" href={hrefOf(slug)}>
      {children}
      {/* The image already names the link. */}
      <span className="shot-name" aria-hidden="true">
        {name}
      </span>
    </a>
  );
}

/** What is under the window: the command and its progress, only for the eye, and the technologies by area. */
function StopLog({ stop }) {
  const { lang, t } = useLanguage();
  return (
    <div className="log" data-log>
      <div aria-hidden="true">
        <p>
          <span className="log-prompt">$</span>
          {` npm run build -- ${stop.number}_${stop.id}`}
        </p>
        <p className="log-progress">
          <span className="log-blocks"></span>
          {/* buildLog.ts writes in it during the journey. */}
          <span data-log-status>{builtText(t.work)}</span>
        </p>
      </div>
      <p className="log-stack" data-stack>
        {stackOf(stop).map(({ area, techs }) => (
          <Fragment key={area.id}>
            <span className="log-area">
              <span>{localize(area.shortName ?? area.name, lang)}</span>
              {techs.map((tech) => (
                <Fragment key={tech}>
                  {' '}
                  <span className="log-tech">{tech}</span>
                </Fragment>
              ))}
            </span>{' '}
          </Fragment>
        ))}
      </p>
    </div>
  );
}

export default function ProjectStop({ stop }) {
  const { lang, t } = useLanguage();
  const name = localize(stop.name, lang);
  const headingId = `work-stop-${stop.id}`;
  const isLab = stop.projects.length > 1;

  return (
    <article className="stop" data-stop={stop.id} data-tour-stop aria-labelledby={headingId}>
      <div className="frame">
        <div className="panel" data-tour-panel>
          <p className="panel-number">{stop.number}</p>
          <h3 id={headingId}>
            {/* The effect of the title adds its layers beside this one. */}
            <span key={lang}>{name}</span>
          </h3>
          <p className="panel-line" data-line>
            {/* typedLine.ts writes inside it: another element in each language. */}
            <span key={lang}>{stop.line[lang]}</span>
          </p>
          {/* The role is for Safari, which forgets it in a list without its marks. */}
          <ul className="panel-points" role="list">
            {stop.points.map(({ slug, name: pointName, text }) => (
              <li key={text.es}>
                <span>
                  {slug && (
                    <>
                      <a href={hrefOf(slug)}>{localize(pointName, lang)}</a>
                      {': '}
                    </>
                  )}
                  {text[lang]}
                </span>
              </li>
            ))}
          </ul>
          {!isLab && <PanelButtons slug={stop.id} name={name} />}
        </div>
        <div className="place">
          <div className="big" data-window>
            <p className="big-bar">
              <span className="big-dots" aria-hidden="true">
                <span></span>
                <span></span>
                <span></span>
              </span>
              <span className="window-address">{stop.address}</span>
            </p>
            {/* One on its own has the code trail over it, out of the element where it compiles. */}
            <div className="big-shots" data-trail={isLab ? undefined : ''}>
              {stop.projects.map((slug) => {
                const shot = (
                  <div data-compile-shot>
                    <img
                      src={projectBySlug.get(slug).image}
                      alt={`${t.projects.screenshotAlt} ${localize(shortNames[slug], lang)}`}
                      {...captureSizes[slug]}
                      loading="lazy"
                    />
                  </div>
                );
                return (
                  <div key={slug} className="big-shot" data-shot-of={slug} data-code={codeOf(slug)}>
                    {isLab ? (
                      <CaseLink slug={slug} name={localize(stop.points.find((point) => point.slug === slug).name, lang)}>
                        {shot}
                      </CaseLink>
                    ) : (
                      shot
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          <StopLog stop={stop} />
        </div>
      </div>
    </article>
  );
}
