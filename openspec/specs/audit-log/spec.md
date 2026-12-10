# audit-log Specification

## Purpose
Registro inmutable de las operaciones que piden los usuarios de cada organización, con su resultado y los valores de antes y después sin datos personales, su retención y quién puede leerlo (D-53).

## Requirements

### Requirement: Operation entries
The system SHALL record one operation entry for every create, modify, delete, approve, reject, role, invitation and session operation that a user requests through the API, successful or not, with the instant, the user, the organization, the site when there is one, the type and identifier of the element, its display name when it is not personal data, the action, the result and the correlation identifier of the request.

#### Scenario: Rename a space
- **WHEN** an administrator renames the space "Cocheras" to "Estacionamiento"
- **THEN** there is an operation entry with that user, the organization, the site, the element type space, its identifier, the action update, the result success and the correlation identifier of the request

#### Scenario: Rejected operation
- **WHEN** a caller tries to delete a space with children without its contents and the system responds with HTTP 409
- **THEN** there is an operation entry with the action delete and the result conflict, and the space is kept

#### Scenario: Session operations
- **WHEN** a user signs in, fails to sign in with a wrong password, switches its active organization or signs out
- **THEN** there is an operation entry for each of them, and the one of the failed sign-in has no password

#### Scenario: Deletion with contents
- **WHEN** an administrator deletes the car park with its contents
- **THEN** its operation entry lists how many spaces, access points, permissions and other elements were deleted

#### Scenario: Reads are not recorded
- **WHEN** a user lists the spaces of a site
- **THEN** no operation entry is recorded

### Requirement: Values before and after without personal data
The system SHALL store, in the entry of a modification, the previous and the new value of each changed field, and in the entry of a creation or deletion the values of the element, except for the fields of the person record and the values of credentials, of which it SHALL store only the names of the changed fields.

#### Scenario: Change of a schedule
- **WHEN** an administrator changes a schedule from "8 a 17" to "8 a 18"
- **THEN** the entry shows the field of the end with 17 before and 18 after

#### Scenario: Correction of a person record
- **WHEN** an administrator corrects the phone and the address of a person
- **THEN** the entry lists the names phone and address and contains neither the old nor the new values

#### Scenario: New credential
- **WHEN** an administrator registers a card for a subject
- **THEN** the entry has the type of the credential and never its value or its hash

### Requirement: Immutable operation log
The system SHALL NOT let any user or the application modify or delete operation entries, and SHALL remove them only when they exceed the retention of their organization, which defaults to 365 days and is configurable from 30 to 3650 days by administrators of the organization.

#### Scenario: The application cannot change entries
- **WHEN** the application role tries to update or delete an operation entry
- **THEN** the database rejects the operation

#### Scenario: Purge after the retention
- **WHEN** the retention of an organization is 90 days and the daily purge runs
- **THEN** the entries of that organization older than 90 days no longer exist and the newer ones are kept

#### Scenario: Retention out of range
- **WHEN** an administrator sets a retention of 10 days
- **THEN** the system responds with HTTP 400 and the retention does not change

### Requirement: Reading the operation log
The system SHALL let administrators of the organization read all its operation entries, SHALL let any other member read only its own entries, SHALL filter them by user, period, site, element type and action, return them from the newest, page them, and SHALL NOT return entries of another organization.

#### Scenario: Administrator reads all
- **WHEN** an administrator lists the operation entries of the last week filtered by a guard
- **THEN** the system returns the operations of that guard from the newest

#### Scenario: A member reads its own
- **WHEN** a guard lists the operation entries without filters
- **THEN** the system returns only the operations of that guard, also when the guard asks for those of another user

#### Scenario: Entries of another organization
- **WHEN** an administrator of organization A lists the operation entries
- **THEN** no entry of organization B is returned, even if the application omits the filter
