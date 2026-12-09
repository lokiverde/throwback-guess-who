import { redirect } from "next/navigation";
import { slides } from "@/lib/game/admin-view";
import { currentAdmin } from "@/lib/game/auth";
import { GAME } from "@/lib/game/config";
import { getRepo } from "@/lib/game/server";
import Slideshow from "../../_components/Slideshow";

export const dynamic = "force-dynamic";

export default async function PresentPage() {
  if (!(await currentAdmin())) redirect("/admin");
  const repo = getRepo();
  const [rows, game] = await Promise.all([repo.rows(), repo.game()]);
  return <Slideshow slides={slides(rows, game)} groupName={GAME.groupName} meetingLabel={GAME.meetingLabel} />;
}
