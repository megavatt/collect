import CollectionForm from "@/components/admin/CollectionForm";

export default function NewCollectionPage() {
  return (
    <div className="card admin-card">
      <div className="card-body p-4">
        <h2 className="h5 mb-4">Новая коллекция</h2>
        <CollectionForm />
      </div>
    </div>
  );
}