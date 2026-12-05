import { useEffect,useState } from 'react'
import api from '../services/api'
import { TutorVideo } from './tutors/TutorVideo'

export function TutorExtras({id,video}:{id:string;video?:string}) {
  const [reviews,setReviews]=useState<{stars:number;comment:string}[]>([])
  const [error,setError]=useState(false)
  useEffect(()=>{let active=true;api.get(`/tutors/${id}/reviews`).then(({data})=>{
    if(active){setReviews(data.data);setError(false)}
  }).catch(()=>{if(active)setError(true)});return()=>{active=false}},[id])
  return <div className="mt-5 space-y-4 rounded-xl border border-border bg-surface p-6">
    {video && <section><h2 className="mb-2 font-semibold">Meet your tutor</h2>
        <TutorVideo id={id} name="Your tutor" url={video} /></section>}
    <h2 className="font-semibold">Student reviews</h2>
    {error?<p>Reviews could not load.</p>:reviews.length?<><p className="text-sm text-text-secondary">{reviews.length} {reviews.length === 1 ? 'review' : 'reviews'} from students</p>{reviews.map((r,i)=><blockquote key={i}><b>{r.stars}/5</b> · {r.comment}</blockquote>)}</>:<p>No reviews yet.</p>}
  </div>
}
