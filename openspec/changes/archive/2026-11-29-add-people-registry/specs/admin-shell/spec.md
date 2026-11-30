## MODIFIED Requirements

### Requirement: Access screen for subjects
The web application SHALL list the subjects of the chosen site with the name and document of their persons, SHALL show the credentials and grants of the chosen subject and the record of its person according to the permissions of the user, and SHALL let users who manage access and people of the whole site register subjects with the full person record, correct records, and maintain credentials and grants. Dates and times SHALL be entered and shown in the time zone of the site.

#### Scenario: List subjects
- **WHEN** a user with permission to read access opens the access section of a site
- **THEN** the application lists the subjects of the site as "Last names, First names" with their document, ordered by last names, and lets the user filter them by name or document number

#### Scenario: Subject details
- **WHEN** a user chooses a subject
- **THEN** the application shows its credentials with their type and whether they are valid, not valid yet or expired, and its grants with the effect, the target with its full path, the schedule, the validity and the remaining uses

#### Scenario: Full person record
- **WHEN** an administrator registers a subject
- **THEN** the form asks, in sections, for the document (type, issuing country and number), last names and first names, birth date, sex, nationality, phone, email and address, and marks every missing required field next to it

#### Scenario: Existing person
- **WHEN** an administrator types a document that is already in the registry
- **THEN** the form fills in the record of that person, says that the person is already registered and that changes apply to the whole platform, and saving links the subject to that person

#### Scenario: Record by permission
- **WHEN** an administrator chooses a subject
- **THEN** the application shows the full record of its person, and a guard sees only the name and document

#### Scenario: Incomplete record
- **WHEN** a user opens a subject created before the registry existed
- **THEN** the application marks that its record is incomplete and, to an administrator, offers to complete it

#### Scenario: No personal data
- **WHEN** an administrator opens or saves the record of a person
- **THEN** no personal data of the record is in the address of the page, the storage of the browser or the console

#### Scenario: Register a credential
- **WHEN** an administrator registers a card with a value for a subject
- **THEN** the credential appears in the details of the subject without its value, and the value is no longer in the form, the address of the page or the storage of the browser

#### Scenario: PIN is hidden while typing
- **WHEN** an administrator types the value of a PIN credential
- **THEN** the field hides the value

#### Scenario: Duplicate credential
- **WHEN** an administrator registers a credential with the type and value of another credential of the site
- **THEN** the form shows the message of the server and the credential is not created

#### Scenario: Grant to a unit within a schedule
- **WHEN** an administrator grants a subject access to unit 5B with the schedule "Lunes a viernes de 8 a 17"
- **THEN** the grant appears in the details of the subject with its target "Torre A › Piso 5 › 5B" and its schedule

#### Scenario: Validity in the time zone of the site
- **WHEN** an administrator of a site in America/Argentina/Cordoba gives a grant validity from 2026-12-01 08:00
- **THEN** the application sends the instant 2026-12-01T11:00:00Z and shows 01/12/2026 08:00 back, whatever the time zone of the browser

#### Scenario: Deny grant
- **WHEN** an administrator creates a grant with the deny effect
- **THEN** the form does not offer a maximum of uses, and the grant is marked as a denial that wins over any permission

#### Scenario: Subject in use
- **WHEN** an administrator deletes a subject that has credentials or grants and confirms
- **THEN** the application shows the message of the server and the subject stays in the list

#### Scenario: Read-only users
- **WHEN** a guard opens the access section
- **THEN** the application shows the subjects with name and document, their credentials and grants and the schedules without any action to create, modify or delete
