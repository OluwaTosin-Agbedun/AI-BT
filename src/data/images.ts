import type { Programme } from "@/data/programmes";
import {
  certificateCourses,
  emergingProfessionalsCourses,
  mitaAcademyCourses,
  executiveEducationCourses,
  corporateGovernmentProgrammes,
} from "@/data/programmes";

/**
 * Photography used across the site.
 *
 * Every image here depicts Nigerian / African professionals, civil servants and
 * learners, so the imagery matches AIBT's actual audience — the previous set was
 * generic Western campus stock sitting under alt text that described African
 * participants.
 *
 * Images are served from images.unsplash.com, which is already allowed in
 * `next.config.ts` under `images.remotePatterns`. Every ID below was loaded and
 * inspected before being added: a surprising number of Unsplash IDs 404, and a
 * dead ID here renders as a broken box on a live page. If you add one, load it
 * first.
 *
 * Aspect ratios follow the placement conventions used by large business-school
 * sites: 16:9 for card thumbnails and in-page banners, 4:3 for the portrait-ish
 * panel beside page hero copy.
 */

const UNSPLASH = "https://images.unsplash.com";

/** Build a sized, cropped Unsplash URL. */
function photo(id: string, width = 1200): string {
  return `${UNSPLASH}/${id}?auto=format&fit=crop&w=${width}&q=80`;
}

/** Images beside the hero copy on each top-level page, and in-page banners. */
export const pageImages = {
  /**
   * Home hero — full-bleed background behind white copy, so it is requested at
   * a large width and must stay legible under a navy overlay. Chosen because the
   * crowd sits right-of-centre, leaving the left third calm behind the headline.
   */
  homeHero: {
    src: photo("photo-1778876088510-84d7d8defaaa", 2000),
    alt: "Nigerian professionals and public servants seated in a lecture hall during an AIBT session",
  },
  /** Home — the "training for governments, agencies and organisations" band. */
  homeInstitutional: {
    src: photo("photo-1739298061707-cefee19941b7"),
    alt: "Nigerian public sector and corporate teams working through a session around a boardroom table",
  },
  /** About — institutional governance and academic leadership. */
  about: {
    src: photo("photo-1573164574511-73c773193279"),
    alt: "African professionals and institutional leaders in discussion in a boardroom",
  },
  /** Certificate courses — an individual professional learner. */
  certificateCourses: {
    src: photo("photo-1544813813-2c73bec209ca"),
    alt: "Young Nigerian professional working through a certificate course assignment on a laptop",
  },
  /** Executive education — senior leadership. */
  executiveEducation: {
    src: photo("photo-1613186145425-5bb4eca455d7"),
    alt: "African executive in a professional setting reviewing institutional strategy",
  },
  /** Corporate & government training — commissioning and partnership. */
  corporateGovernment: {
    src: photo("photo-1739285452621-59d92842fcc8"),
    alt: "Nigerian government and corporate representatives agreeing an institutional training partnership",
  },
  /**
   * MITA Academy — public institutions. Must show the people MITA actually
   * trains: adult school leaders, administrators and civil servants on Levels
   * 8–17. Photographs of pupils are wrong here, however school-flavoured they
   * look, because pupils are not the audience.
   */
  mitaAcademy: {
    src: photo("photo-1778876088509-982115d463ef", 2000),
    alt: "Nigerian public institution staff seated in a hall during a MITA Academy session",
  },
  /** Course directory (/programmes) hero background. */
  directory: {
    src: photo("photo-1778877034970-08fe3d245bd4", 2000),
    alt: "Nigerian professionals seated during an AIBT institutional session",
  },
  /** Banner on an individual programme page. */
  programmeDetail: {
    src: photo("photo-1739301674182-452a0f2b14dd"),
    alt: "Nigerian professionals collaborating during an AIBT cohort session",
  },
} as const;

type Picture = { src: string; alt: string };

const card = (id: string, alt: string): Picture => ({ src: photo(id, 640), alt });

/**
 * 16:9 card thumbnails, pooled per course family.
 *
 * A single image per track is not enough: the Certificate Courses page lists 14
 * courses from the `certificate` and `emerging` families, so one image per track
 * meant fourteen cards showing the same two photographs. Each pool therefore
 * holds at least as many images as its family has courses, and the pools that
 * appear together on one page (certificate + emerging) share no images.
 *
 * None of these repeat that page's hero photograph either, so a hero and a card
 * never show the same picture.
 */
const trackImagePools: Record<Programme["track"], Picture[]> = {
  // 9 certificate courses.
  certificate: [
    card("photo-1632923945736-f8d20278a302", "Nigerian professional studying on a laptop at her desk"),
    card("photo-1653669486397-b802144ae64a", "Nigerian professional working at a desk with a laptop"),
    card("photo-1573496528298-f0e9d3c7ce55", "African professional working at a desktop computer"),
    card("photo-1758876202167-f81c995c3fdc", "Young Nigerian professional on a call at her desk"),
    card("photo-1758611972971-1c8b9c6d7822", "Young African professional working at a desk"),
    card("photo-1637684666451-423047d6bf5e", "Nigerian professional studying at a table with a laptop"),
    card("photo-1562910859-be83f1df7b56", "Three African colleagues working together on laptops"),
    card("photo-1583026411217-9d05a70d5230", "African professional making notes during a course"),
    card("photo-1760438336747-ef11cf11a08e", "African professional studying on a laptop"),
  ],
  // 5 emerging-professional courses — must not overlap `certificate` above,
  // because both families are listed on the Certificate Courses page.
  emerging: [
    card("photo-1602788484247-5c1190ca914c", "Young Nigerian professionals working together during a session"),
    card("photo-1758876202618-7197443c717f", "Young Nigerian professional in an office"),
    card("photo-1758876202714-567dad9c5b41", "Young African professional in an office setting"),
    card("photo-1744973149087-179e3ed54eae", "Two young African women attending a training session"),
    card("photo-1653565684985-0b1a64cf7afc", "Group of young African professionals around a table"),
  ],
  // 8 MITA Academy courses. MITA trains adults — school leaders,
  // administrators and civil servants on Levels 8–17 — so every image here
  // shows an adult cohort. Classroom-of-pupils photographs were removed: they
  // depict the institutions MITA's participants run, not the participants.
  mita: [
    card("photo-1653565685060-e15e492a7fda", "Facilitator presenting to public institution staff"),
    card("photo-1573167036629-fd1d76448ddf", "Public service staff attending a training room session"),
    card("photo-1650433181924-ec812797ee56", "Administrator addressing colleagues in a meeting room"),
    card("photo-1573167659694-342d570ce45a", "Public sector colleagues in discussion during a session"),
    card("photo-1632923943917-a1dd60878fa4", "Two administrators working together at a desk"),
    card("photo-1778877031917-82a1b4bae3bc", "Institutional cohort seated in a training hall"),
    card("photo-1761666519915-857c3656b856", "Community and institutional stakeholders at a briefing"),
    card("photo-1761666520005-3ffcf13e74c8", "Group of participants seated during an institutional session"),
  ],
  // 6 executive education courses — senior leadership.
  executive: [
    card("photo-1653669486816-660abac02954", "African executive reviewing documents in an office"),
    card("photo-1653669486491-4061c06f5029", "Senior African executive in her office"),
    card("photo-1758519288548-046187014c85", "Two African executives working together on a laptop"),
    card("photo-1758519289587-addc908423e9", "Two African executives in discussion"),
    card("photo-1573167627769-e201a7ddf409", "Senior colleagues in a boardroom discussion"),
    card("photo-1602699121555-2640db5a4639", "African executive in a professional setting"),
  ],
  // 6 corporate & government programmes — institutional engagements.
  corporate: [
    card("photo-1716399233137-5f18a8e3520d", "Nigerian government and corporate officials at a training engagement"),
    card("photo-1739285452629-2672b13fa42d", "Officials in discussion during an institutional briefing"),
    card("photo-1653566031587-74f7d86a2e71", "Institutional team working together around a table"),
    card("photo-1548838670-cb67b43a6adb", "Nigerian agency field staff in high-visibility uniform"),
    card("photo-1695133139822-7fefea85cc59", "Public service staff running a service-delivery session"),
    // Also appears as a MITA Academy card. The two never share a page, and
    // within any single page every image is still distinct.
    card("photo-1778877031917-82a1b4bae3bc", "Institutional cohort seated in a training hall"),
  ],
};

/**
 * Courses in declaration order per family, used to hand each course a distinct
 * image from its pool. Kept deterministic (position-based, not random) so a
 * course keeps the same picture between server render and client hydration.
 */
const familyOrder: Record<Programme["track"], Programme[]> = {
  certificate: certificateCourses,
  emerging: emergingProfessionalsCourses,
  mita: mitaAcademyCourses,
  executive: executiveEducationCourses,
  corporate: corporateGovernmentProgrammes,
};

const imageBySlug = new Map<string, Picture>();
for (const track of Object.keys(familyOrder) as Programme["track"][]) {
  const pool = trackImagePools[track];
  familyOrder[track].forEach((programme, i) => {
    imageBySlug.set(programme.slug, pool[i % pool.length]);
  });
}

/** The 16:9 thumbnail for a specific course. */
export function programmeImage(programme: Programme): Picture {
  return imageBySlug.get(programme.slug) ?? trackImagePools[programme.track][0];
}
