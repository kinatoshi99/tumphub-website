import {
  Root as Accordion,
  AccordionContent,
  AccordionHeader,
  AccordionItem,
  AccordionTrigger,
} from '@animate-ui/react/primitives/radix-ui/accordion'

const items = [
  { id: 'pos', q: 'Tumphub คืออะไร', a: 'โปรแกรม POS สำหรับร้านปุ๋ยยา ขับเคลื่อนด้วย AI' },
  { id: 'ads', q: 'ช่วยยิง Ads การเกษตรได้ไหม', a: 'ได้ ครอบคลุมการทำ Ads ปุ๋ยยาออนไลน์' },
  { id: 'start', q: 'เริ่มใช้งานอย่างไร', a: 'ติดต่อทีมงานเพื่อเริ่มต้นใช้งานได้เลย' },
]

export default function FaqAccordion() {
  return (
    <Accordion type="single" collapsible className="w-full max-w-xl text-left">
      {items.map((item) => (
        <AccordionItem key={item.id} value={item.id} className="border-b border-white/15">
          <AccordionHeader>
            <AccordionTrigger className="w-full cursor-pointer py-4 text-left text-lg font-medium">
              {item.q}
            </AccordionTrigger>
          </AccordionHeader>
          <AccordionContent className="pb-4 text-white/70">{item.a}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  )
}
