import FaqAccordion from './components/FaqAccordion'
import Aurora from './components/react-bits/Aurora'
import ShinyText from './components/react-bits/ShinyText'
import SplitText from './components/react-bits/SplitText'

export default function App() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden">
      <div className="absolute inset-0">
        <Aurora />
      </div>
      <div className="relative z-10 flex flex-col items-center gap-4 px-6 text-center">
        <SplitText
          text="Tumphub"
          className="text-6xl font-bold md:text-8xl"
          tag="h1"
        />
        <ShinyText
          text="POS ร้านปุ๋ยยา ขับเคลื่อนด้วย AI"
          className="text-xl md:text-2xl"
        />
        <div className="mt-8 w-full">
          <FaqAccordion />
        </div>
      </div>
    </main>
  )
}
