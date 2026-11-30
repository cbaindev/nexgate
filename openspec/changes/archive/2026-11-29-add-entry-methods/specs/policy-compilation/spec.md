## ADDED Requirements

### Requirement: Policy format v2 with entry methods
The system SHALL compile policies in format 2, where each credential also states whether it is a document and, for documents, the positions in the policy of the active PIN credentials of the same subject, and SHALL NOT compile policies in format 1 anymore.

#### Scenario: Document with the PIN of its subject
- **WHEN** a subject with a document credential and a PIN holds a grant that covers an access point and its policy is compiled
- **THEN** the document credential is marked as a document and lists the position of that PIN

#### Scenario: PIN of another subject
- **WHEN** two subjects of the site have PINs
- **THEN** the document credential of each one lists only the PIN of its own subject

#### Scenario: Suspended credentials are left out
- **WHEN** a credential is suspended
- **THEN** the compiled policy does not contain it, neither as a credential nor in the PINs of a document

#### Scenario: Format version
- **WHEN** a policy is compiled
- **THEN** its format is 2
