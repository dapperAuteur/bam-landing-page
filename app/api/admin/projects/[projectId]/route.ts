import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth/authOptions'
import clientPromise from '@/lib/db/mongodb'
import { v2 as cloudinary } from 'cloudinary'
import { accessCodeError, normalizeAccessCode } from '@/lib/access/rules'

export async function GET(request: NextRequest, props: { params: Promise<{ projectId: string }> }) {
  const params = await props.params;
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user?.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const client = await clientPromise
    const db = client.db('bam_portfolio')
    const project = await db.collection('client_projects').findOne({ projectId: params.projectId })

    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    return NextResponse.json({ project })
  } catch (error) {
    console.error('Failed to fetch project:', error)
    return NextResponse.json({ error: 'Failed to fetch project' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest, props: { params: Promise<{ projectId: string }> }) {
  const params = await props.params;
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user?.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const data = await request.json()
    const client = await clientPromise
    const db = client.db('bam_portfolio')

    const { _id, projectId, createdAt, statusHistory, ...updateData } = data

    // A new or changed code needs MIN_ACCESS_CODE_LENGTH characters; an unchanged one passes at
    // any length, so an older project's client keeps the code they have (lib/access/rules.ts).
    let codeChanged = false
    if ('accessCode' in updateData || 'settings' in updateData) {
      const existing = await db
        .collection('client_projects')
        .findOne({ projectId: params.projectId }, { projection: { accessCode: 1, settings: 1 } })
      if (!existing) {
        return NextResponse.json({ error: 'Project not found' }, { status: 404 })
      }
      const previous = normalizeAccessCode(existing.accessCode) ?? ''
      const next = 'accessCode' in updateData ? normalizeAccessCode(updateData.accessCode) : previous
      if (next === null) {
        return NextResponse.json({ error: 'Access code must be text' }, { status: 400 })
      }
      const requirePassword = Boolean(
        'settings' in updateData ? updateData.settings?.requirePassword : existing.settings?.requirePassword
      )
      const codeError = accessCodeError({ previous, next, requirePassword })
      if (codeError) {
        return NextResponse.json({ error: codeError }, { status: 400 })
      }
      if ('accessCode' in updateData) {
        updateData.accessCode = next
        codeChanged = next !== previous
      }
    }

    const result = await db.collection('client_projects').updateOne(
      { projectId: params.projectId },
      { $set: { ...updateData, updatedAt: new Date() } }
    )

    if (result.matchedCount === 0) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    // A new code signs out everyone who opened the portal with the old one: their next request
    // gets 401 and the code form.
    if (codeChanged) {
      await db.collection('client_sessions').deleteMany({ projectId: params.projectId })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Failed to update project:', error)
    return NextResponse.json({ error: 'Failed to update project' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, props: { params: Promise<{ projectId: string }> }) {
  const params = await props.params;
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user?.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const client = await clientPromise
    const db = client.db('bam_portfolio')

    const project = await db.collection('client_projects').findOne({ projectId: params.projectId })
    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    // Clean up Cloudinary assets
    if (project.media?.length > 0) {
      cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET
      })
      try {
        await cloudinary.api.delete_resources_by_prefix(`bam-photography/projects/${params.projectId}`)
      } catch (err) {
        console.error('Cloudinary cleanup error:', err)
      }
    }

    await db.collection('client_projects').deleteOne({ projectId: params.projectId })
    // Also clean up sessions
    await db.collection('client_sessions').deleteMany({ projectId: params.projectId })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Failed to delete project:', error)
    return NextResponse.json({ error: 'Failed to delete project' }, { status: 500 })
  }
}
