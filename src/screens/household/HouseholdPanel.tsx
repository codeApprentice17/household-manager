import { useEffect, useState } from "react";

import type {
  HouseholdContext,
  HouseholdInvitation,
  HouseholdMember,
} from "../../models/Household";
import {
  createHouseholdInvitation,
  listHouseholdInvitations,
  listHouseholdMembers,
  revokeHouseholdInvitation,
} from "../../services/householdInvitationDataAccess";

interface HouseholdPanelProps {
  household: HouseholdContext;
}

type PanelDataState =
  | { status: "loading" }
  | {
      status: "loaded";
      members: HouseholdMember[];
      invitations: HouseholdInvitation[];
    }
  | { status: "error" };

function createInvitationUrl(householdId: string, invitationId: string) {
  const url = new URL(window.location.href);
  url.search = "";
  url.searchParams.set("householdInvite", householdId);
  url.searchParams.set("invitation", invitationId);
  return url.toString();
}

export function HouseholdPanel({ household }: HouseholdPanelProps) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<PanelDataState>({ status: "loading" });
  const [shareableLink, setShareableLink] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  async function loadPanelData() {
    try {
      const [members, invitations] = await Promise.all([
        listHouseholdMembers(household),
        listHouseholdInvitations(household),
      ]);
      setState({ status: "loaded", members, invitations });
    } catch {
      setState({ status: "error" });
    }
  }

  useEffect(() => {
    let isCurrentRequest = true;

    Promise.all([
      listHouseholdMembers(household),
      listHouseholdInvitations(household),
    ])
      .then(([members, invitations]) => {
        if (isCurrentRequest) {
          setState({ status: "loaded", members, invitations });
        }
      })
      .catch(() => {
        if (isCurrentRequest) setState({ status: "error" });
      });

    return () => {
      isCurrentRequest = false;
    };
  }, [household.householdId, household.ownerUid, household.role]);

  async function handleCreateInvitation(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving || household.role !== "owner") return;

    setIsSaving(true);
    setFeedback(null);
    setShareableLink(null);

    try {
      const invitation = await createHouseholdInvitation(household, email);
      setShareableLink(
        createInvitationUrl(household.householdId, invitation.id),
      );
      setEmail("");
      await loadPanelData();
      setFeedback("Invitation created. Copy the link and share it with the intended person.");
    } catch {
      setFeedback("We couldn't create this invitation. Please check the email address and try again.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCopyLink() {
    if (!shareableLink) return;

    try {
      await navigator.clipboard.writeText(shareableLink);
      setFeedback("Invitation link copied.");
    } catch {
      setFeedback("Copy wasn't available. Select and copy the invitation link below.");
    }
  }

  async function handleRevoke(invitationId: string) {
    try {
      await revokeHouseholdInvitation(household, invitationId);
      await loadPanelData();
      setFeedback("Invitation revoked.");
    } catch {
      setFeedback("We couldn't revoke this invitation. Please try again.");
    }
  }

  return (
    <section className="surface-card household-panel" aria-labelledby="household-heading">
      <div className="section-heading">
        <div>
          <p className="section-eyebrow">SHARED ACCESS</p>
          <h2 id="household-heading">Your household</h2>
        </div>
        <span className="household-role">{household.role}</span>
      </div>

      {state.status === "loading" && <p role="status">Loading household members…</p>}
      {state.status === "error" && (
        <div>
          <p role="alert">We couldn't load household details.</p>
          <button className="button button--secondary" onClick={() => void loadPanelData()} type="button">
            Try again
          </button>
        </div>
      )}
      {state.status === "loaded" && (
        <>
          <h3>Members</h3>
          <ul className="household-member-list">
            {state.members.map((member) => (
              <li key={member.userId}>
                <span>{member.email || "Household member"}</span>
                <span>{member.role}</span>
              </li>
            ))}
          </ul>

          {household.role === "owner" && (
            <>
              <h3>Invite someone</h3>
              <form className="household-invitation-form" onSubmit={handleCreateInvitation}>
                <label htmlFor="household-invite-email">Their email address</label>
                <input
                  autoComplete="email"
                  id="household-invite-email"
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  type="email"
                  value={email}
                />
                <button className="button button--primary" disabled={isSaving} type="submit">
                  {isSaving ? "Creating invitation…" : "Create invitation link"}
                </button>
              </form>

              {shareableLink && (
                <div className="household-invitation-link">
                  <label htmlFor="household-invitation-link">Invitation link</label>
                  <input id="household-invitation-link" readOnly value={shareableLink} />
                  <button className="button button--secondary" onClick={() => void handleCopyLink()} type="button">
                    Copy link
                  </button>
                </div>
              )}

              <h3>Pending invitations</h3>
              {state.invitations.filter((invitation) => invitation.status === "pending").length === 0 ? (
                <p className="empty-state">No pending invitations.</p>
              ) : (
                <ul className="household-invitation-list">
                  {state.invitations
                    .filter((invitation) => invitation.status === "pending")
                    .map((invitation) => (
                      <li key={invitation.id}>
                        <span>{invitation.email}</span>
                        <button
                          className="button button--text button--danger"
                          onClick={() => void handleRevoke(invitation.id)}
                          type="button"
                        >
                          Revoke
                        </button>
                      </li>
                    ))}
                </ul>
              )}
            </>
          )}
        </>
      )}

      {feedback && <p role="status">{feedback}</p>}
    </section>
  );
}
