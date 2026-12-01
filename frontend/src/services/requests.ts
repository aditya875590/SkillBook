import api from './api'
export interface CommunicationRequest {
  request: {id:string;studentId:string;tutorId:string;kind:'CONVERSATION'|'CONSULTATION'|'LESSON';state:'PENDING'|'ACCEPTED'|'DECLINED'|'CANCELLED'|'EXPIRED';subject:string;reason:string;introduction?:string;bookingId?:string;video:boolean;seen:boolean;createdAt:string;expiresAt:string}
  studentName:string;tutorName:string;startAt?:string;endAt?:string;amount?:number;currency?:string;bookingStatus?:string
}
export async function listRequests():Promise<CommunicationRequest[]> {return (await api.get('/requests')).data.data}
export async function requestAction(id:string,action:string,slotId?:string):Promise<CommunicationRequest> {
  return (await api.post(`/requests/${id}/actions`,{action,slotId})).data.data
}
