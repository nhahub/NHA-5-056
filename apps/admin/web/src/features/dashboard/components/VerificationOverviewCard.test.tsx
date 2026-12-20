import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import {
  VerificationOverviewCard,
  type PipelineGroup,
} from "./VerificationOverviewCard";

const applications: PipelineGroup = {
  id: "applications",
  title: "Provider applications",
  description: "Onboarding review pipeline",
  total: 10,
  stages: [
    {
      id: "submitted",
      label: "Submitted",
      count: 4,
      href: "/providers?status=submitted",
      tone: "info",
    },
    {
      id: "under_review",
      label: "Under review",
      count: 2,
      href: "/providers?status=under_review",
      tone: "progress",
    },
    {
      id: "interview_required",
      label: "Interview",
      count: 2,
      href: "/providers?status=interview_required",
      tone: "warning",
    },
    {
      id: "approved",
      label: "Approved",
      count: 1,
      href: "/providers?status=approved",
      tone: "success",
    },
    {
      id: "rejected",
      label: "Rejected",
      count: 1,
      href: "/providers?status=rejected",
      tone: "danger",
    },
  ],
};

describe("VerificationOverviewCard", () => {
  it("uses readable foreground counts, semantic accents, accurate proportions and centered wrap", () => {
    render(
      <MemoryRouter>
        <VerificationOverviewCard groups={[applications]} />
      </MemoryRouter>,
    );

    const submittedLink = screen.getByRole("link", { name: /Submitted/ });
    expect(submittedLink).toHaveAttribute(
      "href",
      "/providers?status=submitted",
    );
    expect(submittedLink).toHaveClass("bg-info");
    expect(within(submittedLink).getByText("4")).toHaveClass("text-foreground");

    const distribution = screen.getByRole("img", {
      name: "Provider applications: 10 total across statuses",
    });
    const segments = [...distribution.querySelectorAll("[title]")];
    expect(
      segments.map((segment) => (segment as HTMLElement).style.width),
    ).toEqual(["40%", "20%", "20%", "10%", "10%"]);

    const stageList = screen
      .getByRole("heading", { name: "Provider applications" })
      .closest("section")
      ?.querySelector("ul");
    expect(stageList?.children[3]).toHaveClass("sm:col-start-2");
    expect(stageList?.children[4]).toHaveClass("sm:col-start-4");
  });

  it("keeps zero-count queues visible without presenting a false distribution", () => {
    const emptyPipeline: PipelineGroup = {
      id: "verifications",
      title: "Patient verifications",
      description: "Identity verification pipeline",
      total: 0,
      stages: [
        {
          id: "pending",
          label: "Pending",
          count: 0,
          href: "/patients?status=pending",
          tone: "warning",
        },
        {
          id: "verified",
          label: "Verified",
          count: 0,
          href: "/patients?status=verified",
          tone: "success",
        },
        {
          id: "rejected",
          label: "Rejected",
          count: 0,
          href: "/patients?status=rejected",
          tone: "danger",
        },
      ],
    };

    render(
      <MemoryRouter>
        <VerificationOverviewCard groups={[emptyPipeline]} />
      </MemoryRouter>,
    );

    expect(
      screen.getByText("No records in this pipeline yet."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("img", { name: /status distribution/ }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Pending/ })).toHaveAttribute(
      "href",
      "/patients?status=pending",
    );
  });
});
