export type Appointment = {id:string;event_date:string;contact:string;guests:number};

export function calendarFile(booking:Appointment, channel:string, now=new Date()) {
  const start=booking.event_date.replaceAll("-","");
  const following=new Date(booking.event_date+"T00:00:00Z");
  following.setUTCDate(following.getUTCDate()+1);
  const end=following.toISOString().slice(0,10).replaceAll("-","");
  const stamp=now.toISOString().replace(/[-:]/g,"").replace(/\.\d{3}/,"");
  const prefix=channel==="test"?"PROVA - ":channel==="legacy"?"Storico - ":"";
  return [
    "BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Ospite//Agenda//IT","CALSCALE:GREGORIAN",
    "BEGIN:VEVENT","UID:"+booking.id+"@ospite","DTSTAMP:"+stamp,
    "DTSTART;VALUE=DATE:"+start,"DTEND;VALUE=DATE:"+end,
    "SUMMARY:"+prefix+"Ospite - "+booking.guests+" ospiti",
    "CLASS:PRIVATE","TRANSP:TRANSPARENT","END:VEVENT","END:VCALENDAR",""
  ].join("\r\n");
}
