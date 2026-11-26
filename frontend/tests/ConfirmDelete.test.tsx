import { describe, expect, it } from 'vitest';
import { activityQuestion, contactQuestion, dealQuestion, organizationQuestion } from '../src/components/ConfirmDelete';

describe('the delete question (DEL-1)', () => {
  it("says what happens to an organization's contacts and deals, with counts", () => {
    expect(organizationQuestion({ name: 'Northgate Logistics', contact_count: 4, deal_count: 3 })).toBe(
      "Delete Northgate Logistics? Its 4 contacts will have no organization, and its 3 deals will show No organization. This can't be undone.",
    );
    expect(organizationQuestion({ name: 'Acme', contact_count: 1, deal_count: 1 })).toBe(
      "Delete Acme? Its 1 contact will have no organization, and its 1 deal will show No organization. This can't be undone.",
    );
    expect(organizationQuestion({ name: 'Acme', contact_count: 0, deal_count: 2 })).toBe(
      "Delete Acme? Its 2 deals will show No organization. This can't be undone.",
    );
    expect(organizationQuestion({ name: 'Acme', contact_count: 0, deal_count: 0 })).toBe(
      "Delete Acme? It has no contacts or deals. This can't be undone.",
    );
  });

  it("says a contact's activities go and their deals lose their main contact", () => {
    expect(contactQuestion({ name: 'Dana Ortiz', activity_count: 5, deal_count: 2 })).toBe(
      "Delete Dana Ortiz? The 5 activities logged on them will be deleted, and the 2 deals they're the main contact for will have no main contact. This can't be undone.",
    );
    expect(contactQuestion({ name: 'Dana Ortiz', activity_count: 1, deal_count: 1 })).toBe(
      "Delete Dana Ortiz? The 1 activity logged on them will be deleted, and the deal they're the main contact for will have no main contact. This can't be undone.",
    );
    expect(contactQuestion({ name: 'Lee', activity_count: 0, deal_count: 0 })).toBe(
      "Delete Lee? They have no activities or deals. This can't be undone.",
    );
  });

  it("says a deal's activities and stage changes go with it", () => {
    expect(dealQuestion({ name: 'Northgate renewal', activity_count: 6 })).toBe(
      "Delete Northgate renewal? Its 6 activities, including its stage changes, will be deleted too. This can't be undone.",
    );
    expect(dealQuestion({ name: 'Small', activity_count: 0 })).toBe("Delete Small? It has no activities. This can't be undone.");
  });

  it('asks before deleting an activity', () => {
    expect(activityQuestion('call')).toBe("Delete this call? This can't be undone.");
  });
});
