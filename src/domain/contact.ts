/** Where course requests go. The app opens the mail app; it makes no network call of its own. */
export const COURSE_REQUEST_EMAIL = 'info@playbyplay.hu';

/** A mailto link with a short template. Contains only what the player typed about the course, nothing else. */
export function courseRequestUrl(course: string, country: string): string {
  const subject = 'Course request';
  const body = [
    'Please add this course to the app.',
    '',
    `Course name: ${course.trim()}`,
    `Country: ${country}`,
    'Holes (9 or 18):',
    'Link to the scorecard or a photo (attach it to this email):',
  ].join('\n');
  return `mailto:${COURSE_REQUEST_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
