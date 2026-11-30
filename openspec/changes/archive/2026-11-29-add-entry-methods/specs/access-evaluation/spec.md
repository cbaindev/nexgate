## ADDED Requirements

### Requirement: Typed document needs the PIN
The system SHALL decide with the way the credential was presented, scanned or typed. A document presented typed SHALL be denied with the reason `pin_required` unless a hash of a valid PIN listed for that document is also presented; a scanned document and every other credential SHALL follow the access decision as before. The shared test vectors SHALL include these cases in format 2.

#### Scenario: Scanned document
- **WHEN** a document with an allow entry that applies is presented scanned
- **THEN** the decision is allow with the reason `allowed`

#### Scenario: Typed document with its PIN
- **WHEN** the same document is presented typed together with the PIN of its subject
- **THEN** the decision is allow with the reason `allowed`

#### Scenario: Typed document without PIN
- **WHEN** the same document is presented typed without a PIN, with the PIN of another subject or with an expired PIN
- **THEN** the decision is deny with the reason `pin_required`

#### Scenario: Typed document of a subject without PIN
- **WHEN** a document whose subject has no PIN is presented typed
- **THEN** the decision is deny with the reason `pin_required`

#### Scenario: Simulation with the method
- **WHEN** a caller simulates at an access point a document typed with a PIN
- **THEN** the system decides with the same rule and does not return or log the document or the PIN
