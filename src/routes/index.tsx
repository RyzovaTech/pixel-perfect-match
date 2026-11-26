import { createFileRoute } from "@tanstack/react-router";
import { Workspace } from "@/components/studio/workspace";
export const Route = createFileRoute("/")({ component: () => <Workspace />, head: () => ({ meta: [{ title: "Ryzova Studio — Your idea. Our engineering." }] }) });
