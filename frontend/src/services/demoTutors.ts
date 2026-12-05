import type { TutorSearchParams, TutorSummary } from '../types'

export interface DemoTutor extends TutorSummary {
  photoUrl: string
  introVideo: string
  videoTitle: string
  videoSource: string
}

const lessons = [
  {
    subject: 'Mathematics', secondary: 'Linear Algebra',
    video: 'https://www.youtube.com/watch?v=J7DzL2_Na80',
    title: 'The geometry of linear equations · Gilbert Strang',
    source: 'https://ocw.mit.edu/courses/18-06sc-linear-algebra-fall-2011/resources/the-geometry-of-linear-equations/',
    bio: 'Build confidence in algebra and mathematics with visual explanations, worked examples, and a plan tailored to your learning goals.',
  },
  {
    subject: 'Python', secondary: 'Computer Science',
    video: 'https://www.youtube.com/watch?v=nykOeWgQcHM',
    title: 'What is computation? · Ana Bell',
    source: 'https://ocw.mit.edu/courses/6-0001-introduction-to-computer-science-and-programming-in-python-fall-2016/resources/lecture-1-what-is-computation/',
    bio: 'Start coding with practical Python lessons. Learn the fundamentals, ask questions, and build small projects at your own pace.',
  },
  {
    subject: 'Computer Science', secondary: 'Algorithms',
    video: 'https://www.youtube.com/watch?v=0jljZRnHwOI',
    title: 'Branching and iteration · Ana Bell',
    source: 'https://ocw.mit.edu/courses/6-0001-introduction-to-computer-science-and-programming-in-python-fall-2016/resources/lecture-2-branching-and-iteration/',
    bio: 'Learn to break problems into manageable steps. Explore programming logic, loops, and algorithms through hands-on exercises.',
  },
  {
    subject: 'Data Science', secondary: 'Mathematics',
    video: 'https://www.youtube.com/watch?v=J7DzL2_Na80',
    title: 'Linear algebra foundations · Gilbert Strang',
    source: 'https://ocw.mit.edu/courses/18-06sc-linear-algebra-fall-2011/resources/the-geometry-of-linear-equations/',
    bio: 'Understand the mathematics behind data. Connect vectors, matrices, and analytical thinking to practical data-science problems.',
  },
]

// Fictional showcase profiles, never accounts or bookable marketplace inventory.
const names = [
  'Maya Sharma', 'Daniel Brooks', 'Sofia Patel', 'James Wilson',
  'Aisha Khan', 'Oliver Chen', 'Priya Mehta', 'Noah Williams',
  'Emma Thompson', 'Arjun Rao', 'Isabella Garcia', 'Ethan Miller',
  'Zara Ahmed', 'Lucas Martin', 'Ananya Singh', 'Leo Anderson',
  'Amelia Scott', 'Rohan Kapoor', 'Chloe Bennett', 'Omar Hassan',
]

export const demoTutors: DemoTutor[] = names.map((name, index) => {
  const lesson = lessons[index % lessons.length]
  return {
    id: `demo-profile-${index + 1}`, userId: `demo-teacher-${index + 1}`, name,
    bio: lesson.bio, experienceYears: 3 + index % 10, hourlyRate: 400 + index * 75,
    rating: Number((4.9 - (index % 5) * 0.1).toFixed(1)),
    skills: [lesson.subject, lesson.secondary].map(name => ({ id: `demo-${name.toLowerCase().replace(/ /g, '-')}`, name })),
    photoUrl: `/images/demo-teachers/teacher-${index + 1}.jpg`,
    introVideo: lesson.video, videoTitle: lesson.title, videoSource: lesson.source,
  }
})

export const demoSkills = [...new Map(demoTutors.flatMap(tutor => tutor.skills).map(skill => [skill.id, skill])).values()]
  .sort((a, b) => a.name.localeCompare(b.name))

export function findDemoTutor(id?: string) {
  return demoTutors.find(tutor => tutor.userId === id)
}

export function searchDemoTutors(params: TutorSearchParams = {}): DemoTutor[] {
  const query = params.q?.trim().toLowerCase()
  const rows = demoTutors.filter(tutor =>
    (!query || `${tutor.name} ${tutor.bio} ${tutor.skills.map(skill => skill.name).join(' ')}`.toLowerCase().includes(query))
    && (!params.skill || tutor.skills.some(skill => skill.name === params.skill))
    && (params.minRate === undefined || tutor.hourlyRate >= params.minRate)
    && (params.maxRate === undefined || tutor.hourlyRate <= params.maxRate)
    && (params.minRating === undefined || tutor.rating >= params.minRating))
  rows.sort((a, b) => params.sort === 'price_asc' ? a.hourlyRate - b.hourlyRate
    : params.sort === 'price_desc' ? b.hourlyRate - a.hourlyRate
    : params.sort === 'name_asc' ? a.name.localeCompare(b.name) : b.rating - a.rating)
  return rows
}
