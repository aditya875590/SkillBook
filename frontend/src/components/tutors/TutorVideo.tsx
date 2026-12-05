import { useState } from 'react'
import { Avatar } from '../ui/Avatar'
import { Icon } from '../ui/Icon'
import { Modal } from '../ui/Modal'

export function introVideoSource(value?: string) {
  if (!value) return null
  try {
    const url = new URL(value)
    if (!['https:', 'http:'].includes(url.protocol)) return null
    if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'www.youtube-nocookie.com'].includes(url.hostname)) {
      const id = url.hostname === 'youtu.be' ? url.pathname.slice(1) : url.searchParams.get('v') || url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1]
      if (id && /^[\w-]{11}$/.test(id)) return { type: 'youtube' as const, src: `https://www.youtube-nocookie.com/embed/${id}?rel=0`, thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` }
      return null
    }
    if (/\.(mp4|webm|ogg)(?:$|\?)/i.test(url.href)) return { type: 'video' as const, src: url.href, thumbnail: undefined }
    return { type: 'link' as const, src: url.href, thumbnail: undefined }
  } catch { return null }
}

export function TutorVideo({ id, name, url, resolved = true, inline = false, sample = false, photoUrl }: { id: string; name: string; url?: string; resolved?: boolean; inline?: boolean; sample?: boolean; photoUrl?: string }) {
  const [playing, setPlaying] = useState(false)
  const [failedThumbnail, setFailedThumbnail] = useState('')
  const [failedVideo, setFailedVideo] = useState(false)
  const source = introVideoSource(url)
  const videoTitle = sample ? `Demo lesson for ${name}` : `${name}'s introduction video`
  const player = source && source.type !== 'link' && <>
    {source.type === 'youtube'
      ? <iframe className="sb-video" src={source.src} title={videoTitle} allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
      : <video className="sb-video" src={source.src} aria-label={videoTitle} controls playsInline preload="metadata" onError={() => setFailedVideo(true)} />}
    {failedVideo && <p role="alert">This video could not be played. <a className="underline" href={source.src} target="_blank" rel="noreferrer">Open the original video</a>.</p>}
    {inline && <a className="tutor-external-video" href={url} target="_blank" rel="noreferrer">Watch on original site <Icon name="arrow" /></a>}
  </>
  return <div className="tutor-video">
    {inline ? player : <>
    <div className="tutor-video-poster">
      {source?.thumbnail && failedThumbnail !== source.thumbnail
        ? <img src={source.thumbnail} alt={`${name}'s introduction video`} width="640" height="360" onError={() => setFailedThumbnail(source.thumbnail!)} />
        : <Avatar userId={id} name={name} src={photoUrl} className="tutor-video-photo" />}
      {source && source.type !== 'link' && <button className="tutor-play" aria-label={`Play ${name}'s introduction`} onClick={() => { setFailedVideo(false); setPlaying(true) }}><Icon name="play" /></button>}
      <span className="tutor-video-caption">{source ? 'Meet your tutor' : 'Get to know your tutor'}</span>
    </div>
    </>}
    {!source && resolved && <p className="tutor-no-video">No playable introduction video is available.</p>}
    {source?.type === 'link' && <a className="tutor-external-video" href={source.src} target="_blank" rel="noreferrer">Open introduction video <Icon name="arrow" /></a>}
    {playing && source && source.type !== 'link' && <Modal title={`Meet ${name}`} onClose={() => setPlaying(false)}>
      {player}
    </Modal>}
  </div>
}
