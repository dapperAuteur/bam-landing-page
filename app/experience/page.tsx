import { Metadata } from 'next'
import ExperienceHeader from './../../components/experiences/ExperienceHeader'
import ExperienceTimeline from './../../components/experiences/ExperienceTimeline'
import TechnicalSkills from './../../components/experiences/TechnicalSkills'
import ProjectHighlights from './../../components/experiences/ProjectHighlights'
import { getExperiencesWithOverrides } from '@/lib/experienceData'
import { getProjectsWithOverrides } from '@/lib/projectData'
import { getSkillsWithOverrides } from '@/lib/skillCategoryData'

export const metadata: Metadata = {
  title: 'Experience | Brand Anthony McDonald - Developer Relations & Brand Ambassador',
  description: 'Developer Relations at Dgraph, freeCodeCamp and PhxJS community leadership, brand ambassador work and technical education.',
  alternates: { canonical: 'https://brandanthonymcdonald.com/experience' },
  openGraph: {
    title: 'Experience | Brand Anthony McDonald',
    description: 'Developer Relations at Dgraph, freeCodeCamp and PhxJS community leadership, brand ambassador work and technical education.',
    url: 'https://brandanthonymcdonald.com/experience',
    siteName: 'Brand Anthony McDonald',
    type: 'profile',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Experience | Brand Anthony McDonald',
    description: 'Developer Relations and Brand Ambassador experience.',
  },
}

export default async function ExperiencePage() {
  const [experiences, projects, skills] = await Promise.all([
    getExperiencesWithOverrides(),
    getProjectsWithOverrides(),
    getSkillsWithOverrides(),
  ])

  return (
    <main className="min-h-screen bg-gray-50 pt-20">
      <ExperienceHeader />
      <ExperienceTimeline experiences={experiences} />
      <TechnicalSkills skillCategories={skills} />
      <ProjectHighlights projects={projects} />
    </main>
  )
}