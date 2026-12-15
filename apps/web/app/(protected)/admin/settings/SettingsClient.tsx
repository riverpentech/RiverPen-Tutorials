"use client";

import { useClientQuery, useMutation, useQueryClient } from "@/lib/client-data-hooks";
import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "@/lib/notifications";
import { getPlatformSettings, savePlatformSetting } from "@/files/admin.functions";
import PageHeader from "@/components/shared/PageHeader";
import LoadingBlock from "@/components/shared/LoadingBlock";
import QueryState from "@/components/shared/QueryState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { ApiRow } from "@/files/api-shapes";


export default function SettingsClient({ initialData }: { initialData: ApiRow[] }) {
  const { data, isLoading, error, refetch } = useClientQuery(getPlatformSettings, ["platform-settings"], {}, { initialData });
  const save = (savePlatformSetting);
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState(null);
  const [form, setForm] = useState({ key: "", value: "", label: "", description: "" });

  const mutation = useMutation({
    mutationFn: (payload) => save({ data: payload }),
    onSuccess: () => {
      toast.success("Setting saved.");
      setDialog(null);
      queryClient.invalidateQueries({ queryKey: ["platform-settings"] });
    },
    onError: (error) => toast.error(error?.message || "The setting could not be saved."),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Platform configuration"
        description="Operational values the platform reads at runtime. Payment credentials live in Secrets, never here."
        actions={
          <Button
            size="sm"
            onClick={() => {
              setForm({ key: "", value: "", label: "", description: "" });
              setDialog({});
            }}
          >
            <Plus className="mr-1 h-3.5 w-3.5" /> New setting
          </Button>
        }
      />

      {isLoading ? (
        <LoadingBlock label="Loading settings" />
      ) : error && !data?.length ? (
        <QueryState
          isEmpty
          error={error}
          onRetry={() => void refetch().catch(() => undefined)}
          errorTitle="Settings could not be loaded"
        >
          {null}
        </QueryState>
      ) : !data?.length ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center">
          <p className="font-heading text-base font-bold">No settings defined yet</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            Add operational settings such as the support email, platform announcement, or default course currency.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {data.map((setting) => (
            <div key={setting.id} className="surface flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{setting.label || setting.key}</p>
                <p className="font-mono text-[11px] text-muted-foreground">{setting.key}</p>
                {setting.description && <p className="mt-1 text-xs text-muted-foreground">{setting.description}</p>}
              </div>
              <p className="max-w-[240px] truncate rounded bg-secondary/60 px-2 py-1 text-sm">{setting.value}</p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setForm({
                    key: setting.key,
                    value: setting.value,
                    label: setting.label || "",
                    description: setting.description || "",
                  });
                  setDialog(setting);
                }}
              >
                Edit
              </Button>
            </div>
          ))}
        </div>
      )}

      {dialog && (
        <Dialog open onOpenChange={() => setDialog(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="text-base">{dialog.id ? "Edit setting" : "New setting"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="s-key">Key</Label>
                <Input id="s-key" value={form.key} onChange={(e) => setForm({ ...form, key: e.target.value })} placeholder="support_email" className="mt-1.5" disabled={Boolean(dialog.id)} />
              </div>
              <div>
                <Label htmlFor="s-label">Label</Label>
                <Input id="s-label" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="s-value">Value</Label>
                <Input id="s-value" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="s-desc">Description</Label>
                <Input id="s-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1.5" />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
              <Button
                disabled={form.key.trim().length < 2 || form.value === "" || mutation.isPending}
                onClick={() => mutation.mutate({ ...form, settingId: dialog.id })}
              >
                Save setting
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
