## ADDED Requirements

### Requirement: Document entry method
The system SHALL keep, for every subject linked to a person of the registry, one credential of the document type derived from the document of that person, SHALL create it when the subject is linked, recompute it when the document of the person changes and delete it when the subject is unlinked or deleted, and SHALL store only the keyed hash of the document with the key of the site. The system SHALL NOT allow creating, modifying or deleting a document credential through the credential operations.

#### Scenario: Registering a person creates the document method
- **WHEN** a caller registers a subject with a complete person record whose document is DNI 30.123.456 of Argentina
- **THEN** the credentials of that subject include one of the document type, marked as automatic, without the number or its hash

#### Scenario: Correcting the document recomputes the method
- **WHEN** the document number of a linked person is corrected
- **THEN** the document credential of that subject matches the new document and no longer the old one

#### Scenario: Deleting the subject removes the method
- **WHEN** a subject linked to a person is deleted
- **THEN** its document credential no longer exists and no longer opens any access point

#### Scenario: Manual document credential
- **WHEN** a caller registers, modifies or deletes a credential of the document type through the credential operations
- **THEN** the system responds with HTTP 400 and nothing changes

#### Scenario: Subject without a person
- **WHEN** a subject has no person record
- **THEN** it has no document credential

### Requirement: Credential suspension
The system SHALL let callers with permission to manage access suspend and enable again any credential of the site, SHALL leave a suspended credential out of every compiled policy, and SHALL keep the suspension when a document credential is recomputed.

#### Scenario: Suspend a lost document
- **WHEN** an administrator suspends the document credential of a subject
- **THEN** that document is denied with the reason `credential_invalid` and the other credentials of the subject keep working

#### Scenario: Enable it again
- **WHEN** an administrator enables a suspended credential
- **THEN** it opens again where the grants of its subject allow

#### Scenario: Suspension survives a correction
- **WHEN** the document of a person whose document credential is suspended is corrected
- **THEN** the recomputed document credential stays suspended
