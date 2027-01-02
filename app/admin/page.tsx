"use client";

import { useRouter } from "next/navigation";
import Insights from "../Insights";

export default function AdminPage() {
  const router = useRouter();
  return (
    <Insights
      local={[]}
      standalone
      back={() => router.push("/")}
      reopen={() => router.push("/")}
    />
  );
}
