import GameHeader from "./_components/GameHeader";
import EventIntro from "./_components/EventIntro";

export default function Home() {
  return (
    <main className="px-5 py-10">
      <GameHeader />
      <div className="mt-8">
        <EventIntro />
      </div>
      <p className="mx-auto mt-6 max-w-md rounded-xl bg-white p-4 text-center text-sm ring-1 ring-slate-200">
        To send your photo, open the personal link in your invite email. It&apos;s just for you, so each member has
        their own.
      </p>
    </main>
  );
}
