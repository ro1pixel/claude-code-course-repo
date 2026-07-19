import { BarChart3 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export function ReportsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Reports</h1>
        <p className="text-muted-foreground">Summaries and insights from your team data.</p>
      </div>

      <Card>
        <CardContent className="flex flex-col items-center justify-center gap-3 py-20 text-center">
          <BarChart3 className="size-10 text-muted-foreground" />
          <div>
            <p className="text-lg font-medium">Coming soon</p>
            <p className="text-sm text-muted-foreground">This page hasn&apos;t been built yet.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
