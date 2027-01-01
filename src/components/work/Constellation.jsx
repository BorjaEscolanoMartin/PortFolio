// src/components/work/Constellation.jsx
// The stack and the projects, from src/data. Markup of lab-efectos' scroll-tour demo (1c3fbdb):
// the data-* attributes are where S-constellation hooks on. The attributes that the effect writes
// (data-state, data-selection, aria-pressed, style) are never rendered here.
import { projects } from '../../data/projects';
import { stack } from '../../data/stack';
import { captureSizes, shortNames, workStops } from '../../data/work';
import { localize } from '../../i18n/localize';
import { useLanguage } from '../../i18n/useLanguage';
import { hrefOf } from './stopLinks';

const projectBySlug = new Map(projects.map((project) => [project.slug, project]));
const techIdByName = new Map(stack.flatMap((area) => area.techs).map((tech) => [tech.name, tech.id]));
/** In the order of the chapter. */
const chapterProjects = workStops.flatMap((stop) => stop.projects).map((slug) => projectBySlug.get(slug));
const projectsUsing = (techName) => chapterProjects.filter((project) => project.technologies.includes(techName));

function Star({ tech }) {
  const uses = projectsUsing(tech.name).length;
  return (
    <li>
      <button
        type="button"
        className="star"
        data-tech={tech.id}
        data-main={tech.main ? '' : undefined}
        data-uses={uses > 1 ? uses : undefined}
        aria-describedby={`work-tech-${tech.id}`}
      >
        <span className="star-dot" data-tech-dot></span>
        <span className="star-name">{uses > 1 ? `${tech.name} · ${uses}` : tech.name}</span>
      </button>
    </li>
  );
}

function Capture({ slug, alt }) {
  return (
    <span className="shot" data-shot>
      <span className="shot-mask" data-shot-mask>
        <img src={projectBySlug.get(slug).image} alt={alt} {...captureSizes[slug]} loading="lazy" />
      </span>
    </span>
  );
}

/**
 * What the link of a project to its stop needs, whether it is a window or a capture of the lab. During the
 * effects, workEffects.ts takes the page there without changing the URL.
 */
const projectLink = (slug, stop) => ({
  href: hrefOf(stop.id),
  'data-project': slug,
  'data-techs': projectBySlug.get(slug).technologies.map((name) => techIdByName.get(name)).join(' '),
  'aria-describedby': `work-project-${slug}`,
});

function WindowBar({ address }) {
  return (
    <span className="window-bar" aria-hidden="true">
      <span className="window-dots"></span>
      <span className="window-address">{address}</span>
    </span>
  );
}

function ProjectWindow({ stop, lang, tapHint }) {
  const label = (
    // The hint is written by the CSS, on mobile, once the project has been tapped.
    <span className="window-label" data-window-label data-tap-hint={` · ${tapHint}`}>
      <span className="window-mark">
        <span className="window-number">{stop.number}</span>
      </span>{' '}
      <span className="window-name">{localize(stop.name, lang)}</span>
      {/* Seen once the journey has passed (data-passed on the item); its room is always there. */}
      <span className="window-check" aria-hidden="true"></span>
    </span>
  );

  if (stop.projects.length === 1) {
    return (
      <a className="window" {...projectLink(stop.id, stop)}>
        <span className="mini" data-mini>
          <WindowBar address={stop.address} />
          {/* The label already names the link. */}
          <Capture slug={stop.id} alt="" />
        </span>
        {label}
      </a>
    );
  }
  return (
    <div className="window" data-project-group>
      <span className="mini" data-mini>
        <WindowBar address={stop.address} />
        <span className="group-shots">
          {stop.projects.map((slug) => (
            <a key={slug} className="group-shot" {...projectLink(slug, stop)}>
              <Capture slug={slug} alt={localize(shortNames[slug], lang)} />
            </a>
          ))}
        </span>
      </span>
      {label}
    </div>
  );
}

export default function Constellation({ labelledBy }) {
  const { lang, t } = useLanguage();
  const { work } = t;

  return (
    <div className="constellation" data-constellation role="group" aria-labelledby={labelledBy}>
      <div className="galaxies">
        {stack.map((area) => (
          <div key={area.id} className="galaxy" data-galaxy={area.id}>
            <h3 className="galaxy-title" data-galaxy-title>
              {localize(area.name, lang)} · <span data-galaxy-count>{area.techs.length}</span>
              <span className="galaxy-total">{` ${work.countOf} ${area.techs.length}`}</span>
            </h3>
            <ul className="stars">
              {area.techs.map((tech) => (
                <Star key={tech.id} tech={tech} />
              ))}
            </ul>
          </div>
        ))}
      </div>
      <ol className="windows">
        {workStops.map((stop) => (
          <li key={stop.id}>
            <ProjectWindow stop={stop} lang={lang} tapHint={work.tapAgain} />
          </li>
        ))}
      </ol>
      <div className="sr-only">
        {chapterProjects.map(({ slug, technologies }) => (
          <p key={slug} id={`work-project-${slug}`}>{`${work.technologies}: ${technologies.join(', ')}.`}</p>
        ))}
        {stack.flatMap((area) => area.techs).map((tech) => (
          <p key={tech.id} id={`work-tech-${tech.id}`}>
            {`${work.projects}: ${projectsUsing(tech.name).map(({ slug }) => localize(shortNames[slug], lang)).join(', ')}.`}
          </p>
        ))}
      </div>
    </div>
  );
}
