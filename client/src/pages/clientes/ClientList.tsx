import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../lib/api";
import { PageHeader, Button, EmptyState } from "../../components/ui/primitives";
import { DataTable, type Column } from "../../components/ui/DataTable";
import { Drawer } from "../../components/ui/Drawer";
import { ClientForm } from "./ClientForm";
import type { Client } from "../../lib/types";

export default function ClientList() {
  const { activeOrgSlug } = useAuth();
  const nav = useNavigate();
  const [rows, setRows] = useState<Client[]>([]);
  const [open, setOpen] = useState(false);

  function load() {
    if (!activeOrgSlug) return;
    api<Client[]>("/clients", { orgSlug: activeOrgSlug }).then(setRows).catch(() => {});
  }
  useEffect(load, [activeOrgSlug]);

  const columns: Column<Client>[] = [
    { header: "Nome", cell: (c) => <span className="font-medium">{c.name}</span> },
    { header: "Tipo", cell: (c) => c.type },
    { header: "Documento", cell: (c) => c.document ?? "—" },
    { header: "E-mail", cell: (c) => c.email ?? "—" },
  ];

  return (
    <>
      <PageHeader
        title="Clientes"
        subtitle={`${rows.length} cadastrados`}
        action={<Button onClick={() => setOpen(true)}>Novo cliente</Button>}
      />
      <DataTable
        columns={columns}
        rows={rows}
        onRowClick={(c) => nav(`/clientes/${c.id}`)}
        empty={<EmptyState title="Nenhum cliente ainda" hint="Clique em 'Novo cliente' para cadastrar." />}
      />
      <Drawer open={open} onClose={() => setOpen(false)} title="Novo cliente">
        <ClientForm
          onSaved={() => {
            setOpen(false);
            load();
          }}
        />
      </Drawer>
    </>
  );
}
