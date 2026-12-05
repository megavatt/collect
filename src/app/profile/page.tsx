import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ProfileForm from "@/components/ProfileForm";
import MyCollections from "@/components/collect/MyCollections";
import { getSessionUser, isProfileComplete } from "@/lib/auth";
import { getMyCollections } from "@/lib/collect";
import { decryptContact } from "@/lib/crypto";
import { parseDeliveryServices } from "@/lib/delivery";

export const metadata: Metadata = {
  title: "Личный кабинет — Собирушка",
  robots: { index: false, follow: false },
};

export default async function ProfilePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!isProfileComplete(user)) redirect("/onboarding");

  const myCollections = await getMyCollections(user.id);

  return (
    <div className="container profile-shell">
      <h1 className="h3 mb-4">
        <i className="bi bi-person-circle me-2" />
        Личный кабинет
      </h1>
      <ProfileForm
        initial={{
          nickname: user.nickname,
          city: user.city,
          avatar: user.avatar,
          delivery: user.delivery,
          deliveryServices: parseDeliveryServices(user.deliveryServices),
          contact: user.contactEnc
            ? decryptContact(user.contactEnc) ?? ""
            : "",
          provider: user.provider,
        }}
      />
      <MyCollections entries={myCollections} />
    </div>
  );
}