"use client";

import { useClientQuery, useMutation, useQueryClient } from "@/lib/client-data-hooks";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "@/lib/notifications";
import { deleteCategory, listCategoriesForAdmin, saveCategory } from "@/files/admin.functions";
import PageHeader from "@/components/shared/PageHeader";
import LoadingBlock from "@/components/shared/LoadingBlock";
import QueryState from "@/components/shared/QueryState";
import { Button } from "@/components/ui/button";
import ConfirmActionDialog from "@/components/shared/ConfirmActionDialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { ApiRow } from "@/files/api-shapes";

export default function CategoriesClient({ initialData }: { initialData: ApiRow[] }) {
  const { data, isLoading, error, refetch } = useClientQuery(listCategoriesForAdmin, ["admin-categories"], {}, { initialData });
  const save = saveCategory;
  const remove = deleteCategory;
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState(null);
  const [form, setForm] = useState({ name: "", description: "", position: 0 });
  const [deleteTarget, setDeleteTarget] = useState(null);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-categories"] });
    queryClient.invalidateQueries({ queryKey: ["categories"] });
  };

  const mutation = useMutation({
    mutationFn: (payload) => save({ data: payload }),
    onSuccess: () => {
      toast.success("Category saved.");
      setDialog(null);
      refresh();
    },
    onError: (error) => toast.error(error?.message || "The category could not be saved."),
  });

  const deleteMutation = useMutation<string>({
    mutationFn: (categoryId) => remove({ data: { categoryId } }),
    onSuccess: () => { toast.success("Category deleted."); setDeleteTarget(null); refresh(); },
    onError: (error) => toast.error(error?.message || "The category could not be deleted."),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Categories"
        description="Categories organise the catalogue learners browse."
        actions={
          <Button size="sm" onClick={() => { setForm({ name: "", description: "", position: data?.length || 0 }); setDialog({}); }} className=" hover:scale-95 rounded-md">
             New category
          </Button>
        }
      />

      {isLoading ? (
        <LoadingBlock label="Loading categories" />
      ) : error && !(data || []).length ? (
        <QueryState
          isEmpty
          error={error}
          onRetry={() => void refetch().catch(() => undefined)}
          errorTitle="Categories could not be loaded"
        >
          {null}
        </QueryState>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border/80">
          <table className="w-full text-sm">
            <thead className="bg-secondary/60 text-left text-xs uppercase tracking-[0.1em] text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Slug</th>
                <th className="px-4 py-3 font-semibold">Description</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70 bg-card">
              {(data || []).map((category, index) => (
                <tr key={category.id}>
                  <td className="px-4 py-3 font-medium">{category.name}</td>
                  <td className="px-4 py-3 text-muted-foreground">{category.slug}</td>
                  <td className="px-4 py-3 text-muted-foreground">{category.description || "—"}</td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => { setForm({ name: category.name, description: category.description || "", position: index }); setDialog(category); }}
                    >
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setDeleteTarget(category)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {dialog && (
        <Dialog open onOpenChange={() => setDialog(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="text-base">{dialog.id ? "Edit category" : "New category"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="c-name">Name</Label>
                <Input id="c-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="c-desc">Description</Label>
                <Input id="c-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1.5" />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
              <Button
                disabled={form.name.trim().length < 2 || mutation.isPending}
                onClick={() => mutation.mutate({ ...form, categoryId: dialog.id, position: Number(form.position) || 0 })}
              >
                Save
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
      <ConfirmActionDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.name ?? "category"}?`}
        description="This removes the category from the catalogue. Courses assigned to it may need another category."
        pending={deleteMutation.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
