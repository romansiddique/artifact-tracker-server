require('dotenv').config()
const express = require('express')
const app = express()
const cors = require('cors')
const port = 3000

app.use(cors())
app.use(express.json())
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');

app.get('/', (req, res) => {
  res.send('Historical artifacts tracker website is running', process.env.MONGODB_URI)
})




// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(process.env.MONGODB_URI, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

async function run() {
  try {
    // Connect the client to the server	(optional starting in v4.7)
    // await client.connect();

    const artifactsCollection = client.db('artifactsDB').collection('artifactsCollection')
    const likeArtifactsCollection = client.db('artifactsDB').collection('likeArtifactsCollection')

    app.post('/add-artifacts', async(req, res) => {
      const artifactsData = req.body
      const result = await artifactsCollection.insertOne(artifactsData)
      res.send(result)
    })

    app.get('/add-artifacts', async (req, res) => {
      const { searchParams } = req.query
      let query = {}
      if (searchParams) {
        query = {name : {$regex: searchParams, $options: "i"}}
      }
      const artifacts = await artifactsCollection.find(query).toArray()
      res.send(artifacts)
    })
    app.get('/artifact-details/:id', async (req, res) => {
      const id = req.params.id
      const query = { _id: new ObjectId(id) }
      const result = await artifactsCollection.findOne(query)
      res.send(result)
    })


    // liked button artifacts actions
    app.get('/like-count/:artifactId', async (req, res) => {
      const { artifactId } = req.params
      const count = await likeArtifactsCollection.countDocuments({ artifactId })
      res.send({count})
    })
    app.get('/like-check/:artifactId/:likedBy', async (req, res) => {
      const { artifactId, likedBy } = req.params
      const query = { artifactId, likedBy }
      const result = await likeArtifactsCollection.findOne(query)
      res.send({liked : !!result})
    })
    app.post('/like-disLike', async (req, res) => {
      const { artifactId, likedBy } = req.body
      const query = {artifactId, likedBy}
      const existing = await likeArtifactsCollection.findOne(query)
      if (existing) {
        await likeArtifactsCollection.deleteOne(query)
        res.send({liked: false})
      }
      else {
        await likeArtifactsCollection.insertOne(query)
        res.send({liked: true})
      }
    })

    // my like page 
    app.get('/liked-artifacts/:email', async (req, res) => {
      const { email } = req.params
      const likeArtifactsQuery = {likedBy: email}
      const likedArtifacts = await likeArtifactsCollection.find(likeArtifactsQuery).toArray()
      const likedArtifactsIds = likedArtifacts.map(likedArtifact => new ObjectId(likedArtifact.artifactId))

      const artifactsCollectionQuery = { _id: { $in: likedArtifactsIds } }
      const likedArtifactsFromArtifactsCollection = await artifactsCollection.find(artifactsCollectionQuery).toArray()
      res.send(likedArtifactsFromArtifactsCollection)
    })

    // my artifacts actions
    app.get('/my-artifacts/:email', async (req, res) => {
      const { email } = req.params
      const query = { addedByEmail: email }
      const myArtifacts = await artifactsCollection.find(query).toArray()
      res.send(myArtifacts)
    })

    // delete artifacts
    app.delete('/delete-my-artifact/:id', async (req, res) => {
      const { id } = req.params
      const query = { _id: new ObjectId(id) }
      const deleteResult = await artifactsCollection.deleteOne(query)
      res.send(deleteResult)
    })

    // my artifact update
    app.get('/my-artifact-update/:id', async (req, res) => {
      const { id } = req.params
      const query = { _id: new ObjectId(id) }
      const result = await artifactsCollection.findOne(query)
      res.send(result)
    })
    app.patch('/handle-my-artifact-update/:id', async (req, res) => {
      const { id } = req.params
      const data = req.body
      // console.log(data)
      const filter = { _id: new ObjectId(id) }
      const updateArtifact = {
        $set:{
          name: data.name,
          image: data.image,
          type: data.type,
          contex: data.contex,
          description: data.description,
          createdAt: data.createdAt,
          discoveredAt: data.discoveredAt,
          discoverBy: data.discoverBy,
          location: data.location
        }
      }
      const updateResult = await artifactsCollection.updateOne(filter, updateArtifact)
      res.send(updateResult)
    })

    // featured artifact in home page
    app.get('/top-liked-artifact', async (req, res) => {
      const topLiked = await likeArtifactsCollection.aggregate([
        {
          $group: {
            _id: "$artifactId",
            likeCount: {$sum: 1}
          }
        },
        {
          $sort: { likeCount: -1 }
        },
        {
          $limit: 6
        }
      ]).toArray()
      
      const artifactId = topLiked.map(item => new ObjectId(item._id))
      const query = {_id: {$in: artifactId}}
      const artifacts = await artifactsCollection.find(query).toArray()
      
      const finalArtifactsData = artifacts.map(artifact => {
        const matched = topLiked.find(item => item._id === artifact._id.toString())
        return {
          ...artifact,
          likeCount: matched?.likeCount || 0
        }
      })

      res.send(finalArtifactsData)
    })



    // Send a ping to confirm a successful connection
    // await client.db("admin").command({ ping: 1 });
    // console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir);


app.listen(port, () => {
  console.log(`example app listening on port ${port}`)
})